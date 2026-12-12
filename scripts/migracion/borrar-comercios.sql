-- Borra comercios completos (y sus usuarios exclusivos con su login) de la base.
-- Pensado para la base NUEVA después de migrar: la vieja queda como respaldo.
-- Correr en Supabase → SQL editor. Editá la lista de slugs de abajo.
--
-- Seguridad:
--   * Aborta si un slug no existe, si hay más de 5, si alguno es la demo o si
--     alguno tiene plan Fundador (el cliente piloto).
--   * Todo va en una transacción: si algo falla, no se borra nada.
--   * Usuarios: solo borra los que pertenecen ÚNICAMENTE a esos comercios y nunca
--     a un admin de plataforma. Borra también su login de Supabase.
--   * No borra imágenes de Storage.
-- Misma lógica que docs/pruebas-planes/02-limpieza.sql (probada en Postgres 16).

BEGIN;

-- ▼▼▼ LISTA DE COMERCIOS A BORRAR (por slug) ▼▼▼
CREATE TEMP TABLE _borrar_slugs ON COMMIT DROP AS
  SELECT unnest(ARRAY['mamuchi', 'demo-maldonado']) AS slug;
-- ▲▲▲ ─────────────────────────────────────── ▲▲▲

CREATE TEMP TABLE _borrar_tenants ON COMMIT DROP AS
  SELECT t."id", t."slug" FROM "Tenant" t JOIN _borrar_slugs s ON s.slug = t."slug";

DO $$
DECLARE faltan text; fundador text;
BEGIN
  SELECT string_agg(s.slug, ', ') INTO faltan FROM _borrar_slugs s
    WHERE NOT EXISTS (SELECT 1 FROM "Tenant" t WHERE t."slug" = s.slug);
  IF faltan IS NOT NULL THEN
    RAISE EXCEPTION 'No existen estos comercios: %. Abortado: revisar la lista.', faltan;
  END IF;
  IF (SELECT count(*) FROM _borrar_tenants) > 5 THEN
    RAISE EXCEPTION 'Más de 5 comercios en la lista. Abortado: borrar de a pocos.';
  END IF;
  IF EXISTS (SELECT 1 FROM "Tenant" t JOIN _borrar_tenants b ON b."id" = t."id" WHERE t."esDemo") THEN
    RAISE EXCEPTION 'Uno de los comercios es la demo. Abortado.';
  END IF;
  SELECT string_agg(b."slug", ', ') INTO fundador FROM _borrar_tenants b
    JOIN "Subscription" s ON s."tenantId" = b."id" JOIN "Plan" p ON p."id" = s."planId"
    WHERE p."code" = 'FUNDADOR';
  IF fundador IS NOT NULL THEN
    RAISE EXCEPTION 'Tiene plan Fundador (cliente piloto): %. Abortado.', fundador;
  END IF;
END $$;

-- Usuarios que pertenecen SOLO a comercios de la lista (se calcula antes de borrar memberships).
CREATE TEMP TABLE _borrar_users ON COMMIT DROP AS
  SELECT u."id", u."email", u."authUserId"
  FROM "User" u
  WHERE NOT u."isPlatformAdmin"
    AND (EXISTS (SELECT 1 FROM "Membership" m WHERE m."userId" = u."id" AND m."tenantId" IN (SELECT "id" FROM _borrar_tenants))
         OR u."homeTenantId" IN (SELECT "id" FROM _borrar_tenants))
    AND NOT EXISTS (SELECT 1 FROM "Membership" m WHERE m."userId" = u."id" AND m."tenantId" NOT IN (SELECT "id" FROM _borrar_tenants));

-- Devoluciones: cortan la referencia a la venta original para poder borrar ventas.
UPDATE "Sale" SET "referenciaSaleId" = NULL
WHERE "tenantId" IN (SELECT "id" FROM _borrar_tenants) AND "referenciaSaleId" IS NOT NULL;

-- Borra las filas de cada tabla con "tenantId". Si una tabla todavía está referenciada
-- por otra, se reintenta en la pasada siguiente (máximo 20 pasadas).
CREATE TEMP TABLE _borrar_reporte (tabla text PRIMARY KEY, filas int NOT NULL DEFAULT 0) ON COMMIT DROP;

DO $$
DECLARE
  r record;
  n int;
  pendientes int;
  pasada int := 0;
BEGIN
  LOOP
    pasada := pasada + 1;
    pendientes := 0;
    FOR r IN
      SELECT c.table_name
      FROM information_schema.columns c
      JOIN information_schema.tables t ON t.table_schema = c.table_schema AND t.table_name = c.table_name
      WHERE c.table_schema = 'public' AND c.column_name = 'tenantId' AND t.table_type = 'BASE TABLE'
      ORDER BY c.table_name
    LOOP
      BEGIN
        EXECUTE format('DELETE FROM public.%I WHERE "tenantId" IN (SELECT "id" FROM _borrar_tenants)', r.table_name);
        GET DIAGNOSTICS n = ROW_COUNT;
        INSERT INTO _borrar_reporte (tabla, filas) VALUES (r.table_name, n)
          ON CONFLICT (tabla) DO UPDATE SET filas = _borrar_reporte.filas + EXCLUDED.filas;
      EXCEPTION WHEN foreign_key_violation THEN
        pendientes := pendientes + 1;
      END;
    END LOOP;
    EXIT WHEN pendientes = 0;
    IF pasada >= 20 THEN
      RAISE EXCEPTION 'No se pudo limpiar: % tablas siguen referenciadas tras % pasadas.', pendientes, pasada;
    END IF;
  END LOOP;
END $$;

-- Usuarios y comercios.
UPDATE "User" SET "homeTenantId" = NULL
WHERE "homeTenantId" IN (SELECT "id" FROM _borrar_tenants) AND "id" NOT IN (SELECT "id" FROM _borrar_users);
DELETE FROM "User" WHERE "id" IN (SELECT "id" FROM _borrar_users);
DELETE FROM "Tenant" WHERE "id" IN (SELECT "id" FROM _borrar_tenants);

-- Logins de Supabase de esos usuarios.
DELETE FROM auth.users
WHERE "id"::text IN (SELECT "authUserId" FROM _borrar_users WHERE "authUserId" IS NOT NULL)
   OR lower("email") IN (SELECT lower("email") FROM _borrar_users);

-- Resultado: filas borradas por tabla y controles (las dos últimas filas deben dar 0).
-- Las tablas hijas que se borraron en cascada desde otra tabla no aparecen en la lista.
SELECT tabla, filas FROM _borrar_reporte WHERE filas > 0
UNION ALL SELECT '— usuarios borrados', (SELECT count(*) FROM _borrar_users)::int
UNION ALL SELECT '— comercios de la lista que quedan', (SELECT count(*) FROM "Tenant" t JOIN _borrar_slugs s ON s.slug = t."slug")::int
UNION ALL SELECT '— usuarios borrables que quedan', (SELECT count(*) FROM "User" WHERE "id" IN (SELECT "id" FROM _borrar_users))::int;

COMMIT;
