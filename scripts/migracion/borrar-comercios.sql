-- Borra comercios completos (y sus usuarios exclusivos con su login) de la base.
-- Pensado para la base NUEVA después de migrar: la vieja queda como respaldo.
-- Correr en Supabase → SQL editor (Run con todo el texto, sin seleccionar nada).
-- Editá la lista de slugs de abajo.
--
-- Seguridad:
--   * Aborta si un slug no existe, si hay más de 5, si alguno es la demo o si
--     alguno tiene plan Fundador (el cliente piloto).
--   * Todo el borrado es UNA sola instrucción (un bloque DO): si algo falla, no se
--     borra nada. Así funciona igual aunque el editor ejecute cada instrucción por
--     separado (por eso no usa BEGIN/COMMIT ni tablas temporales entre instrucciones).
--   * Usuarios: solo borra los que pertenecen ÚNICAMENTE a esos comercios y nunca
--     a un admin de plataforma. Borra también su login de Supabase.
--   * No borra imágenes de Storage.
-- Misma lógica que docs/pruebas-planes/02-limpieza.sql (probada en Postgres 16).

DO $$
DECLARE
  -- ▼▼▼ LISTA DE COMERCIOS A BORRAR (por slug) ▼▼▼
  slugs text[] := ARRAY['mamuchi', 'demo-maldonado'];
  -- ▲▲▲ ─────────────────────────────────────── ▲▲▲
  tenant_ids text[];
  user_ids   text[];
  auth_ids   text[];
  emails     text[];
  faltan text;
  fundador text;
  r record;
  n int;
  pendientes int;
  pasada int := 0;
  reporte text := '';
BEGIN
  SELECT string_agg(s, ', ') INTO faltan FROM unnest(slugs) s
    WHERE NOT EXISTS (SELECT 1 FROM "Tenant" t WHERE t."slug" = s);
  IF faltan IS NOT NULL THEN
    RAISE EXCEPTION 'No existen estos comercios: %. Abortado: revisar la lista.', faltan;
  END IF;

  SELECT array_agg(t."id"::text) INTO tenant_ids FROM "Tenant" t WHERE t."slug" = ANY (slugs);
  IF cardinality(tenant_ids) > 5 THEN
    RAISE EXCEPTION 'Más de 5 comercios en la lista. Abortado: borrar de a pocos.';
  END IF;
  IF EXISTS (SELECT 1 FROM "Tenant" t WHERE t."id"::text = ANY (tenant_ids) AND t."esDemo") THEN
    RAISE EXCEPTION 'Uno de los comercios es la demo. Abortado.';
  END IF;
  SELECT string_agg(t."slug", ', ') INTO fundador FROM "Tenant" t
    JOIN "Subscription" s ON s."tenantId" = t."id" JOIN "Plan" p ON p."id" = s."planId"
    WHERE t."id"::text = ANY (tenant_ids) AND p."code" = 'FUNDADOR';
  IF fundador IS NOT NULL THEN
    RAISE EXCEPTION 'Tiene plan Fundador (cliente piloto): %. Abortado.', fundador;
  END IF;

  -- Usuarios que pertenecen SOLO a comercios de la lista (antes de borrar memberships).
  SELECT array_agg(u."id"::text), array_agg(u."authUserId"::text), array_agg(lower(u."email"))
    INTO user_ids, auth_ids, emails
  FROM "User" u
  WHERE NOT u."isPlatformAdmin"
    AND (EXISTS (SELECT 1 FROM "Membership" m WHERE m."userId" = u."id" AND m."tenantId"::text = ANY (tenant_ids))
         OR u."homeTenantId"::text = ANY (tenant_ids))
    AND NOT EXISTS (SELECT 1 FROM "Membership" m WHERE m."userId" = u."id" AND NOT (m."tenantId"::text = ANY (tenant_ids)));
  user_ids := coalesce(user_ids, '{}');
  auth_ids := coalesce(auth_ids, '{}');
  emails   := coalesce(emails, '{}');

  -- Devoluciones: cortan la referencia a la venta original para poder borrar ventas.
  UPDATE "Sale" SET "referenciaSaleId" = NULL
  WHERE "tenantId"::text = ANY (tenant_ids) AND "referenciaSaleId" IS NOT NULL;

  -- Borra las filas de cada tabla con "tenantId". Si una tabla todavía está
  -- referenciada por otra, se reintenta en la pasada siguiente (máximo 20).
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
        EXECUTE format('DELETE FROM public.%I WHERE "tenantId"::text = ANY ($1)', r.table_name) USING tenant_ids;
        GET DIAGNOSTICS n = ROW_COUNT;
        IF n > 0 THEN reporte := reporte || format(E'\n  %s: %s', r.table_name, n); END IF;
      EXCEPTION WHEN foreign_key_violation THEN
        pendientes := pendientes + 1;
      END;
    END LOOP;
    EXIT WHEN pendientes = 0;
    IF pasada >= 20 THEN
      RAISE EXCEPTION 'No se pudo limpiar: % tablas siguen referenciadas tras % pasadas.', pendientes, pasada;
    END IF;
  END LOOP;

  -- Usuarios y comercios.
  UPDATE "User" SET "homeTenantId" = NULL
  WHERE "homeTenantId"::text = ANY (tenant_ids) AND NOT ("id"::text = ANY (user_ids));
  DELETE FROM "User" WHERE "id"::text = ANY (user_ids);
  DELETE FROM "Tenant" WHERE "id"::text = ANY (tenant_ids);

  -- Logins de Supabase de esos usuarios.
  DELETE FROM auth.users
  WHERE "id"::text = ANY (auth_ids) OR lower("email") = ANY (emails);

  RAISE NOTICE 'Borrados % comercios y % usuarios. Filas por tabla:%',
    cardinality(tenant_ids), cardinality(user_ids), reporte;
END $$;

-- Resultado: los comercios que QUEDAN y cuántos usuarios tiene cada uno.
-- Los de la lista ya no tienen que aparecer. La última fila (usuarios sin
-- comercio) tiene que dar 0 o solo los admins de plataforma.
SELECT t."slug" AS comercio, count(DISTINCT m."userId")::int AS usuarios
FROM "Tenant" t LEFT JOIN "Membership" m ON m."tenantId" = t."id"
GROUP BY t."slug"
UNION ALL
SELECT '— usuarios sin comercio (admins de plataforma u otros)', count(*)::int
FROM "User" u
WHERE NOT EXISTS (SELECT 1 FROM "Membership" m WHERE m."userId" = u."id")
ORDER BY 1;
