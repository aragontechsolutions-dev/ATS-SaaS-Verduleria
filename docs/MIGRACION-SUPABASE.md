# Mover la base de Supabase de São Paulo a EE.UU.

La API corre en Render (Oregon) y la base en Supabase (São Paulo): cada consulta cruza
el continente (~180 ms ida y vuelta) y una pantalla con 10 consultas suma casi 2 s. Con la
base en la misma región que la API, cada consulta tarda 1–2 ms.

**Región:** Render "Oregon" es AWS `us-west-2`. En Supabase elegí **West US (Oregon)**; si
no aparece, **West US (North California)** (~20 ms de Oregon). No elijas Virginia salvo que
también muevas la API.

La copia la hace el workflow **Migrar base de Supabase** (GitHub Actions) siguiendo el
método oficial de Supabase (`supabase db dump` + `psql`), más la copia de Storage y la
reescritura de URLs de imágenes. El proyecto viejo **no se modifica**: es el respaldo hasta
que todo esté verificado.

Qué se copia: todas las tablas y datos, los usuarios de Auth **con sus contraseñas** (y con
los mismos IDs), los buckets y archivos de Storage, y las políticas del bucket `landing`.
Qué no se copia y hay que rehacer a mano: la configuración de Auth (URLs, SMTP, plantillas
de email) y las variables de entorno de Render y Vercel.

---

## A. Preparación (puede hacerse días antes, sin cortar el servicio)

1. **Mergear el PR** que trae este workflow (tiene que estar en `main` para poder correrlo).
2. **Fijar las claves de cifrado en Render** ⚠️ *(crítico)*. Si `PAYMENTS_ENC_KEY` o
   `CUSTOMER_JWT_SECRET` **no existen** en el servicio de la API, hoy se usa en su lugar
   la clave `service_role` del proyecto viejo, y el proyecto nuevo trae otra:
   - Sin `PAYMENTS_ENC_KEY` → los tokens de Mercado Pago guardados no se podrían descifrar.
   - Sin `CUSTOMER_JWT_SECRET` → se cerrarían las sesiones de la tienda online.

   Para cada una que falte, creala en Render con el **valor actual de
   `SUPABASE_SERVICE_ROLE_KEY`**. Guardá, esperá el redeploy y comprobá en la Consola →
   Pagos que los comercios con Mercado Pago siguen "Conectados".
3. **Lugar libre en Supabase:** el plan gratis permite 2 proyectos activos por organización.
   Si ya tenés 2, pausá uno que no uses.
4. **Crear el proyecto nuevo** en la región elegida. Guardá la contraseña de la base.
   No crees tablas ni subas nada: el workflow exige que esté vacío.
5. **Cargar los secrets en GitHub** (repo → Settings → Secrets and variables → Actions):

   | Secret | Dónde se obtiene |
   |---|---|
   | `OLD_DB_URL` | Proyecto viejo → **Connect** → *Session pooler* (puerto 5432), con la contraseña |
   | `NEW_DB_URL` | Igual, en el proyecto nuevo |
   | `OLD_SUPABASE_URL` / `NEW_SUPABASE_URL` | Settings → API → Project URL |
   | `OLD_SERVICE_ROLE_KEY` / `NEW_SERVICE_ROLE_KEY` | Settings → API Keys → `service_role` |
   | `DUMP_PASSPHRASE` | Una frase larga inventada por vos; cifra la copia de respaldo. Guardala. |

   Usá **Session pooler**, no la conexión directa: GitHub no llega por IPv6.
6. **Verificar:** Actions → *Migrar base de Supabase* → Run workflow → modo
   **verificar**. No escribe nada: comprueba los secrets, se conecta a los dos proyectos,
   lista las filas del viejo y confirma que el nuevo está vacío.
7. **Ensayo:** mismo workflow, modo **ensayo**. Vuelca la base vieja y la restaura en
   el proyecto nuevo **dentro de una transacción que se deshace al final**: comprueba que
   todo entra y que las filas coinciden tabla por tabla, y el proyecto nuevo queda vacío.
   No hace falta suspender la API. **No pases a la parte B hasta que el ensayo dé verde.**

   *Nota:* el volcado de roles (`roles.sql`) se guarda en el respaldo pero no se
   restaura: trae ajustes de roles internos de Supabase (`supabase_admin`, …) que un
   proyecto nuevo no deja modificar, y la app no usa roles propios.

## B. El cambio (ventana de ~30 minutos, en horario de poco uso)

No lo hagas durante el mantenimiento programado de Supabase.

1. **Avisá** a los comercios activos. La caja sigue vendiendo sin conexión y sincroniza
   cuando vuelve el servicio, pero el panel no va a andar durante el cambio.
2. **Suspendé la API en Render** (servicio → *Suspend*). Así nadie escribe en la base
   vieja mientras se copia. *Si algo escribe durante la copia, el paso de comparación lo
   detecta y falla.*
3. **Corré el workflow en modo `migrar`** y escribí `MIGRAR` en la confirmación. Hace:
   volcado → copia de respaldo cifrada (artifact, 30 días) → restauración en una sola
   transacción → comparación de filas tabla por tabla → políticas y archivos de Storage →
   URLs de imágenes al proyecto nuevo. El resumen de la corrida muestra cada resultado.
   - Si falla la restauración, el proyecto nuevo queda vacío: corregí y volvé a correr.
   - Si falla solo Storage o solo las URLs, reintentá con `solo-storage` o `solo-urls`.
4. **Auth en el proyecto nuevo:** copiá desde el viejo *Authentication → URL Configuration*
   (Site URL y Redirect URLs) y, si los configuraste, SMTP y plantillas de email.
5. **Render (API)** → Environment, con los datos del proyecto nuevo:
   - `DATABASE_URL` y `DIRECT_URL`: mismo formato que tienen hoy (mismo puerto y mismos
     parámetros), cambiando host, usuario y contraseña.
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
   - **No toques** `PAYMENTS_ENC_KEY` ni `CUSTOMER_JWT_SECRET` (paso A.2).

   Reanudá el servicio (*Resume*) para que tome las variables.
6. **Vercel:** en los proyectos de **panel, caja, repartidor, comprador y consola**,
   cambiá `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` y hacé **Redeploy** de cada uno
   (las variables `VITE_` se graban al compilar). La web pública no usa Supabase.

## C. Verificación

- [ ] Consola: entrás con el usuario dueño.
- [ ] Panel y caja de la demo, de romina y de fede: entran con su contraseña de siempre.
- [ ] La caja sincroniza las ventas que quedaron pendientes durante el cambio.
- [ ] Las fotos de productos y de la web del comercio se ven.
- [ ] Consola → Pagos: los comercios con Mercado Pago siguen "Conectados".
- [ ] Consola → Actividad: aparece actividad nueva y las pantallas responden rápido.

## D. Después

- **Borrar los comercios que no se conservan**, en la base **nueva** y solo después de
  verificar: `scripts/migracion/borrar-comercios.sql` (SQL editor). Trae la lista
  `mamuchi`, `demo-maldonado`; se queda con `demo`, `fede` (piloto, con todos sus usuarios)
  y el usuario dueño. Aborta sin borrar nada si un nombre no existe, si es la demo o si
  tiene plan Fundador.
- **No borres el proyecto viejo todavía.** Pausalo (Settings → General → *Pause project*) y
  dejalo así dos semanas. Si algo falla, se reanuda y se vuelven a poner las variables viejas.
- La copia cifrada queda como artifact de la corrida 30 días. Para abrirla:
  `gpg -d volcado.tgz.gpg > volcado.tgz` (pide `DUMP_PASSPHRASE`).
- Borrá los secrets `OLD_*` de GitHub cuando elimines el proyecto viejo.

## Volver atrás

Mientras no se borre el proyecto viejo, volver atrás es solo restaurar las variables
viejas en Render y Vercel (y reanudar el proyecto si lo pausaste). Lo que se haya vendido
en el proyecto nuevo después del cambio no estaría en el viejo.

## Cómo se probó

- Restauración: volcado y restauración con el mismo comando de `psql` sobre una base con
  las 44 tablas del sistema cargadas → 52 tablas y 435 filas idénticas (incluidos
  `auth.users`, `auth.identities` y Storage), 86 claves foráneas y 29 enums recreados,
  usuarios vinculados a sus logins. Con un error a mitad de camino, la transacción deja el
  destino vacío y la comparación lo marca.
- Storage: contra un simulador de la API de Storage → 253 archivos con contenido y tipo
  idénticos, con paginado (>100), subcarpetas, nombres con espacios y "ñ", bucket faltante
  creado como privado y reintento ante un error 503.
- URLs: reescribe columnas de texto y JSON, no toca URLs de otros sitios, es idempotente y
  rechaza hosts inválidos.
