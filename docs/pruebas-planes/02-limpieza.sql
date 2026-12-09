-- Pruebas de planes · 2) LIMPIEZA. Borra los 3 comercios de prueba y TODO lo suyo.
-- Correr en Supabase → SQL editor DESPUÉS de revisar 01-vista-previa.sql.
--
-- Seguridad:
--   * Solo toca los comercios con slug prueba-comercio / prueba-pro / prueba-full.
--   * Aborta si encuentra más de 3, ninguno, o si alguno es la demo.
--   * Todo va en una transacción: si algo falla, no se borra nada.
--   * Usuarios: solo borra los que pertenecen ÚNICAMENTE a comercios de prueba y
--     nunca a un admin de plataforma. Borra también su login de Supabase.
--   * No borra imágenes de Storage (ver punto D de la vista previa).

BEGIN;

CREATE TEMP TABLE _prueba_tenants ON COMMIT DROP AS
  SELECT "id", "slug" FROM "Tenant"
  WHERE "slug" IN ('prueba-comercio', 'prueba-pro', 'prueba-full');

DO $$
BEGIN
  IF (SELECT count(*) FROM _prueba_tenants) = 0 THEN
    RAISE EXCEPTION 'No hay comercios de prueba para borrar.';
  END IF;
  IF (SELECT count(*) FROM _prueba_tenants) > 3 THEN
    RAISE EXCEPTION 'Se encontraron más de 3 comercios de prueba. Abortado: revisar a mano.';
  END IF;
  IF EXISTS (SELECT 1 FROM "Tenant" t JOIN _prueba_tenants p ON p."id" = t."id" WHERE t."esDemo") THEN
    RAISE EXCEPTION 'Uno de los comercios es la demo. Abortado.';
  END IF;
END $$;

-- Usuarios que pertenecen SOLO a comercios de prueba (se calcula antes de borrar memberships).
CREATE TEMP TABLE _prueba_users ON COMMIT DROP AS
  SELECT u."id", u."email", u."authUserId"
  FROM "User" u
  WHERE NOT u."isPlatformAdmin"
    AND (EXISTS (SELECT 1 FROM "Membership" m WHERE m."userId" = u."id" AND m."tenantId" IN (SELECT "id" FROM _prueba_tenants))
         OR u."homeTenantId" IN (SELECT "id" FROM _prueba_tenants))
    AND NOT EXISTS (SELECT 1 FROM "Membership" m WHERE m."userId" = u."id" AND m."tenantId" NOT IN (SELECT "id" FROM _prueba_tenants));

-- Devoluciones: cortan la referencia a la venta original para poder borrar ventas.
UPDATE "Sale" SET "referenciaSaleId" = NULL
WHERE "tenantId" IN (SELECT "id" FROM _prueba_tenants) AND "referenciaSaleId" IS NOT NULL;

-- Borra las filas de cada tabla con "tenantId". Si una tabla todavía está referenciada
-- por otra, se reintenta en la pasada siguiente (máximo 20 pasadas).
CREATE TEMP TABLE _prueba_reporte (tabla text PRIMARY KEY, filas int NOT NULL DEFAULT 0) ON COMMIT DROP;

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
        EXECUTE format('DELETE FROM public.%I WHERE "tenantId" IN (SELECT "id" FROM _prueba_tenants)', r.table_name);
        GET DIAGNOSTICS n = ROW_COUNT;
        INSERT INTO _prueba_reporte (tabla, filas) VALUES (r.table_name, n)
          ON CONFLICT (tabla) DO UPDATE SET filas = _prueba_reporte.filas + EXCLUDED.filas;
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
WHERE "homeTenantId" IN (SELECT "id" FROM _prueba_tenants) AND "id" NOT IN (SELECT "id" FROM _prueba_users);
DELETE FROM "User" WHERE "id" IN (SELECT "id" FROM _prueba_users);
DELETE FROM "Tenant" WHERE "id" IN (SELECT "id" FROM _prueba_tenants);

-- Logins de Supabase de esos usuarios.
DELETE FROM auth.users
WHERE "id"::text IN (SELECT "authUserId" FROM _prueba_users WHERE "authUserId" IS NOT NULL)
   OR lower("email") IN (SELECT lower("email") FROM _prueba_users);

-- Resultado: filas borradas por tabla y controles (las dos últimas filas deben dar 0).
-- Las tablas hijas que se borraron en cascada desde otra tabla no aparecen en la lista.
SELECT tabla, filas FROM _prueba_reporte WHERE filas > 0
UNION ALL SELECT '— usuarios borrados', (SELECT count(*) FROM _prueba_users)::int
UNION ALL SELECT '— comercios de prueba que quedan', (SELECT count(*) FROM "Tenant" WHERE "slug" IN ('prueba-comercio', 'prueba-pro', 'prueba-full'))::int
UNION ALL SELECT '— usuarios de prueba que quedan', (SELECT count(*) FROM "User" WHERE "id" IN (SELECT "id" FROM _prueba_users))::int;

COMMIT;
