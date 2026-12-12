-- Pruebas de planes · 1) VISTA PREVIA (solo lectura: no modifica nada).
-- Correr en Supabase → SQL editor ANTES de 02-limpieza.sql para ver qué se va a borrar.
-- Los comercios de prueba se identifican SOLO por estos tres slugs:
--   prueba-comercio · prueba-pro · prueba-full

-- A) Comercios de prueba encontrados (deben ser como máximo 3, ninguno demo).
SELECT t."slug", t."nombre", p."code" AS plan, p."precioMensual" AS precio_plan,
       s."estado" AS suscripcion, t."esDemo", t."createdAt"
FROM "Tenant" t
LEFT JOIN "Subscription" s ON s."tenantId" = t."id"
LEFT JOIN "Plan" p ON p."id" = s."planId"
WHERE t."slug" IN ('prueba-comercio', 'prueba-pro', 'prueba-full')
ORDER BY t."slug";

-- B) Filas por tabla que pertenecen a esos comercios (todo esto se borrará).
SELECT c.table_name AS tabla,
       (xpath('/row/n/text()', query_to_xml(format(
          'SELECT count(*) AS n FROM public.%I WHERE "tenantId" IN (SELECT "id" FROM "Tenant" WHERE "slug" IN (''prueba-comercio'',''prueba-pro'',''prueba-full''))',
          c.table_name), false, true, '')))[1]::text::int AS filas
FROM information_schema.columns c
JOIN information_schema.tables t ON t.table_schema = c.table_schema AND t.table_name = c.table_name
WHERE c.table_schema = 'public' AND c.column_name = 'tenantId' AND t.table_type = 'BASE TABLE'
ORDER BY filas DESC, tabla;

-- C) Usuarios que se borrarán: los que pertenecen SOLO a comercios de prueba
--    (nunca un admin de plataforma ni alguien con acceso a otro comercio).
SELECT u."email", u."nombre", u."authUserId" IS NOT NULL AS tiene_login,
       (SELECT string_agg(t."slug", ', ') FROM "Membership" m JOIN "Tenant" t ON t."id" = m."tenantId" WHERE m."userId" = u."id") AS comercios
FROM "User" u
WHERE NOT u."isPlatformAdmin"
  AND (EXISTS (SELECT 1 FROM "Membership" m JOIN "Tenant" t ON t."id" = m."tenantId"
               WHERE m."userId" = u."id" AND t."slug" IN ('prueba-comercio', 'prueba-pro', 'prueba-full'))
       OR u."homeTenantId" IN (SELECT "id" FROM "Tenant" WHERE "slug" IN ('prueba-comercio', 'prueba-pro', 'prueba-full')))
  AND NOT EXISTS (SELECT 1 FROM "Membership" m JOIN "Tenant" t ON t."id" = m."tenantId"
                  WHERE m."userId" = u."id" AND t."slug" NOT IN ('prueba-comercio', 'prueba-pro', 'prueba-full'))
ORDER BY u."email";

-- D) Imágenes subidas por esos usuarios. El script de limpieza NO las borra:
--    si aparece alguna, borrala desde Supabase → Storage → bucket "landing".
SELECT o."name" AS archivo, o."created_at"
FROM storage.objects o
JOIN "User" u ON u."authUserId" = o."owner"::text
WHERE o."bucket_id" = 'landing'
  AND EXISTS (SELECT 1 FROM "Membership" m JOIN "Tenant" t ON t."id" = m."tenantId"
              WHERE m."userId" = u."id" AND t."slug" IN ('prueba-comercio', 'prueba-pro', 'prueba-full'));
