-- Planes v2 (diciembre 2026): nuevos precios y límites.
-- Aplicar en Supabase (SQL editor). Idempotente: se puede correr más de una vez.
--
--   Comercio (BASICO)  $1.500  · 2 usuarios · 1 sucursal · 120 productos
--   Pro      (PRO)     $2.500  · 5 usuarios · 1 sucursal · 1.000 productos
--   Full     (FULL)    $4.000  · ilimitado
--   Fundador (interno) $0      · sin cambios
--
-- Sin descuento para los primeros clientes (se quita la promo "Fundadores").

UPDATE "Plan"
SET "precioMensual" = 1500, "maxUsuarios" = 2, "maxSucursales" = 1, "maxProductos" = 120, "updatedAt" = now()
WHERE "code" = 'BASICO';

UPDATE "Plan"
SET "precioMensual" = 2500, "maxUsuarios" = 5, "maxSucursales" = 1, "maxProductos" = 1000, "updatedAt" = now()
WHERE "code" = 'PRO';

UPDATE "Plan"
SET "precioMensual" = 4000, "updatedAt" = now()
WHERE "code" = 'FULL';

-- Control 1: así quedan los planes.
SELECT "code", "nombre", "precioMensual", "maxUsuarios", "maxSucursales", "maxProductos", "publico"
FROM "Plan"
ORDER BY "orden";

-- Control 2: comercios que YA superan los nuevos límites. No se les borra nada:
-- solo no podrán crear (ni reactivar) más usuarios o productos hasta bajar la
-- cantidad, cambiar de plan o recibir un override en su suscripción.
SELECT t."nombre" AS comercio, p."code" AS plan,
       (SELECT count(*) FROM "Membership" m WHERE m."tenantId" = t."id" AND m."activo") AS usuarios_activos,
       COALESCE(s."overrideMaxUsuarios", p."maxUsuarios") AS max_usuarios,
       (SELECT count(*) FROM "Product" pr WHERE pr."tenantId" = t."id" AND pr."activo") AS productos_activos,
       COALESCE(s."overrideMaxProductos", p."maxProductos") AS max_productos
FROM "Subscription" s
JOIN "Tenant" t ON t."id" = s."tenantId"
JOIN "Plan" p ON p."id" = s."planId"
WHERE (COALESCE(s."overrideMaxUsuarios", p."maxUsuarios") IS NOT NULL
       AND (SELECT count(*) FROM "Membership" m WHERE m."tenantId" = t."id" AND m."activo")
           > COALESCE(s."overrideMaxUsuarios", p."maxUsuarios"))
   OR (COALESCE(s."overrideMaxProductos", p."maxProductos") IS NOT NULL
       AND (SELECT count(*) FROM "Product" pr WHERE pr."tenantId" = t."id" AND pr."activo")
           > COALESCE(s."overrideMaxProductos", p."maxProductos"));

-- Control 3: suscripciones con descuento cargado (para revisar a mano si alguno
-- quedó con la promo "Fundadores" y ya no corresponde).
SELECT t."nombre" AS comercio, s."descuentoPct", s."descuentoHasta", s."descuentoMotivo"
FROM "Subscription" s
JOIN "Tenant" t ON t."id" = s."tenantId"
WHERE COALESCE(s."descuentoPct", 0) > 0;
