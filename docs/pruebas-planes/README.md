# Pruebas de los 3 planes (y limpieza)

Tres comercios de prueba, uno por plan, para comprobar que cada plan habilita y
bloquea lo que corresponde. Al terminar se borran con `02-limpieza.sql` sin tocar a
ningún cliente real.

| Archivo | Qué es |
|---|---|
| `productos-125.csv` | 125 productos de verdulería para probar el límite de productos. |
| `01-vista-previa.sql` | Solo lectura: muestra qué se va a borrar. |
| `02-limpieza.sql` | Borra los 3 comercios de prueba, sus usuarios y sus logins. |

## 0. Antes de empezar

1. Mergear el PR de planes v2 (y este) y esperar el deploy de la API (Render) y del panel (Vercel).
2. Correr `packages/database/prisma/migrations/sql/2026_planes_v2.sql` en Supabase.

**Durante las pruebas no hacer** (afecta a clientes reales o deja datos que el script no borra):

- En la Consola → Facturación: **no** tocar "Generar período actual" (crea facturas para *todos* los comercios) ni "Procesar vencidos" (suspende a cualquiera con deuda).
- No activar la facturación electrónica ni conectar Mercado Pago en los comercios de prueba.
- No marcarlos como demo.
- No subir imágenes (quedan en Storage; si se suben, la vista previa las lista para borrarlas a mano).

## 1. Crear los comercios (Consola → Clientes → Nuevo)

El script reconoce los comercios **solo por el slug**: usá exactamente estos.

| Plan | Nombre | Slug | Email del admin |
|---|---|---|---|
| Comercio | PRUEBA Comercio | `prueba-comercio` | aragontechsolutions+comercio@gmail.com |
| Pro | PRUEBA Pro | `prueba-pro` | aragontechsolutions+pro@gmail.com |
| Full | PRUEBA Full | `prueba-full` | aragontechsolutions+full@gmail.com |

Para los empleados seguí el mismo patrón (`aragontechsolutions+pro2@gmail.com`, etc.):
Gmail los entrega a tu casilla y el sistema los toma como usuarios distintos.

## 2. Pruebas comunes (hacerlas en los 3)

Los comercios arrancan sin productos: **primero importá `productos-125.csv`** (casos B5, P2
y F0) y después hacé estas pruebas.

| # | Prueba | Resultado esperado |
|---|---|---|
| C1 | Entrar al panel con el admin | Entra; la pestaña inicial es Reportes. |
| C2 | Crear un usuario con rol Cajero | Se crea y muestra su contraseña temporal. |
| C3 | Caja: entrar con el cajero y abrir caja | Pide el cambio de contraseña la primera vez; la caja queda abierta. |
| C4 | Vender 1 producto por kilo y 1 por unidad, cobrar en efectivo con vuelto | Calcula el vuelto; sale "Ticket interno". |
| C5 | Cortar el wifi, vender en efectivo, reconectar | Vende sin conexión; al volver, "por sincronizar" baja a 0. |
| C6 | Panel → Stock | Bajó el stock de lo vendido. Registrar una merma también lo baja. |
| C7 | Cerrar la caja contando un monto distinto | Marca la diferencia y pide justificación. |
| C8 | Panel → Reportes | Aparecen las ventas del día. |
| C9 | Consola → Actividad | Aparece el comercio con Panel y Caja, el dispositivo y la hora. |

## 3. Plan Comercio (`prueba-comercio`)

| # | Prueba | Resultado esperado |
|---|---|---|
| B1 | Pestañas del panel | **No** aparecen Compras, Mayoristas, Precios mayoristas, Remitos, Tienda online ni Pedidos. En Productos no está "Precios en masa". |
| B2 | Reportes | La rentabilidad aparece bloqueada; el resto funciona. |
| B3 | Con admin + cajero activos, crear un 3.er usuario | Error: *"Tu plan permite hasta 2 usuarios activos…"*. |
| B4 | Desactivar el cajero y crear el 3.º; después reactivar el cajero | Crear funciona; reactivar da el error de límite. |
| B5 | Productos → Importar CSV → `productos-125.csv` (primero de todo) | 120 creados y 5 filas con el error de límite. |
| B6 | Crear un producto a mano | Error: *"Tu plan permite hasta 120 productos activos…"*. |
| B7 | Desactivar un producto y crear otro | Funciona (los desactivados no cuentan). |
| B8 | Sucursales → crear una segunda | Error: el plan no incluye varias sucursales. |

## 4. Plan Pro (`prueba-pro`)

| # | Prueba | Resultado esperado |
|---|---|---|
| P1 | Pestañas del panel | Aparecen Compras, Mayoristas, Precios mayoristas y Remitos. **No** aparecen Tienda online ni Pedidos. |
| P2 | Importar `productos-125.csv` (primero de todo) | Los 125 se crean (el tope del Pro es 1.000). |
| P3 | Crear usuarios hasta tener 5 activos, después un 6.º | Los 5 entran; el 6.º da el error de límite. |
| P4 | Compras: cargar una compra a un proveedor con merma | Calcula el costo real por kilo. |
| P5 | Productos → Precios en masa | Actualiza los precios. |
| P6 | Precios mayoristas: armar una lista; Mayoristas: crear un cliente con esa lista | Queda asociado. |
| P7 | Caja: elegir ese cliente y vender | Precios netos + IVA 22%; también en el modal de peso. |
| P8 | Venta a cuenta corriente y después registrar el cobro | El saldo sube y baja. |
| P9 | Remitos: crear uno y despacharlo | Se imprime el remito. |
| P10 | App Comprador con un usuario de rol Comprador | Ve el sugerido de compra y puede registrar una compra. |
| P11 | Reportes | La rentabilidad está habilitada. |
| P12 | Sucursales → crear una segunda | Error: el plan no incluye varias sucursales. |

## 5. Plan Full (`prueba-full`)

| # | Prueba | Resultado esperado |
|---|---|---|
| F0 | Importar `productos-125.csv` (primero de todo) | Los 125 se crean. |
| F1 | Pestañas del panel | Aparecen todas. |
| F2 | Sucursales → crear una segunda | Se crea. |
| F3 | Usuarios: crear 6 o más | Sin límite. |
| F4 | Tienda online: activarla y crear una zona de envío | Queda activa. |
| F5 | Abrir la tienda (`/v/prueba-full/tienda`), crear una cuenta y hacer un pedido | Muestra el aviso de privacidad al crear la cuenta y al confirmar; no deja comprar más que el stock. |
| F6 | Panel → Pedidos | Aparece el pedido, en cola hasta que se conecte un repartidor. |
| F7 | App Repartidor con un usuario de rol Repartidor | Recibe el pedido y lo marca entregado. |
| F8 | Balanza en vivo (solo si hay una balanza para conectar) | Lee el peso en la caja. |

## 6. Precios de cada plan (sin facturar)

Correr solo el punto **A** de `01-vista-previa.sql`: la columna `precio_plan` tiene que
mostrar 1500, 2500 y 4000.

## 7. Limpieza

1. Correr `01-vista-previa.sql` completo y revisar:
   - **A**: solo los 3 comercios de prueba, ninguno demo.
   - **C**: solo usuarios de prueba (nunca tu usuario ni el del cliente piloto).
   - **D**: si hay imágenes, borrarlas desde Storage → bucket `landing`.
2. Correr `02-limpieza.sql`. Las últimas tres filas tienen que decir: usuarios borrados = N,
   comercios de prueba que quedan = 0, usuarios de prueba que quedan = 0.
3. Comprobar en la Consola que los comercios de prueba ya no aparecen.

Si el script encuentra algo raro (más de 3 comercios, uno marcado como demo, o algo
que bloquea el borrado), **aborta y no borra nada**.

### Cómo se verificó el script

Se probó en un Postgres 16 con el schema de Prisma, cargando las 44 tablas de cada
comercio (incluidas devoluciones, sesiones de caja y relaciones opcionales), más un
comercio real y la demo:

- Borra el 100% de lo de prueba y deja intactos el comercio real y la demo.
- Conserva al usuario compartido con un comercio real, al admin de plataforma y a los logins ajenos.
- Funciona igual con **todas** las claves foráneas en `RESTRICT` (por si producción difiere del schema).
- Aborta sin cambios si un slug de prueba es la demo, si se corre dos veces o si algo externo bloquea el borrado.
