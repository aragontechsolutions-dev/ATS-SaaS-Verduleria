# Integración de cobros — Fiserv (preparación)

Documento de preparación para la conversación técnica/comercial con Fiserv.
Todavía **no está integrado** (`integrado: false` en `payments.providers.ts`).

Tiene tres partes:

1. **Lo que nosotros le preguntamos a Fiserv** (para decidir alcance y esfuerzo).
2. **Lo que Fiserv probablemente nos pregunte** sobre el SaaS, con respuestas listas.
3. **El punto crítico de compatibilidad** (POS web vs terminal física).

---

## Parte 1 — Preguntas que le hacemos a Fiserv

Ordenadas de lo más crítico para un modelo SaaS hacia abajo.

### 1.1 Modelo de integración (definir primero)
- ¿Qué modalidades ofrecen: **(a)** terminal/pinpad física *integrada* al software,
  **(b)** página de pago alojada (hosted checkout) online, **(c)** API e-commerce con
  tokenización? ¿Cuál recomiendan para una **caja de comercio físico**?
- Mostrador: ¿la terminal se integra con la caja (le mando el monto y me devuelve la
  aprobación) o es **standalone** (el cajero tipea el monto aparte)? → define si evito
  doble digitación y descuadres.
- ¿Tienen **SDK/API documentada** para POS integrado? ¿Qué protocolo (REST, socket
  local, SDK Android)?

### 1.2 Modelo multi-comercio (clave para un SaaS) ⭐
- ¿Puedo **integrar una sola vez** y dar de alta a mis clientes (sub-merchants) bajo mi
  integración, o **cada comercio** contrata y certifica por separado?
- ¿Existe figura de **partner tecnológico / integrador**? Requisitos y contrato.
- ¿Costo o restricción para integrar vía **software de terceros**?
- ¿Soporte técnico para integradores (canal, SLA)?

### 1.3 Documentación, sandbox y certificación
- ¿Ambiente de **pruebas (homologación)** con credenciales y tarjetas/terminales de test?
- ¿**Certificación obligatoria** antes de producción? ¿Cuánto demora y qué piden?

### 1.4 Credenciales y seguridad
- ¿Qué entregan (merchant ID, terminal ID, API key, certificados) y **por comercio o por
  terminal**?
- **PCI-DSS**: ¿la integración toca datos de tarjeta o la terminal/hosted page los aísla?
  (queremos quedar **fuera de alcance PCI**).
- ¿Cómo autentican las llamadas y cómo rotan las credenciales?

### 1.5 Flujo transaccional
- Flujo de venta: request → respuesta. ¿Qué datos devuelven (cód. autorización, últimos 4,
  marca, cuotas, id de transacción)?
- **Anulación/reversa** mismo día y **devolución** posterior: ¿qué API y qué ventana?
- **Idempotencia**: si se corta la red a mitad de pago, ¿cómo consulto el **estado real**
  (query/última transacción) para no cobrar dos veces?
- Propinas, **cuotas/financiación**, descuentos de emisor: ¿los maneja la terminal o los
  mando yo?

### 1.6 Conciliación y liquidación
- ¿Hay **webhook/notificación** o hay que consultar por API?
- **Cierre de lote (Z)**: ¿manual o automático? ¿Lo dispara mi software?
- **Liquidaciones (settlement)**: ¿cuándo acreditan, qué comisión descuentan y cómo lo
  obtengo por API para mostrárselo al comercio?

### 1.7 Medios y régimen Uruguay
- ¿Qué cubre (Visa, Master, **OCA, Cabal**, Amex, débito, Prex…)? ¿**QR** y
  **contactless/NFC**?
- ¿Aplica y reporta la terminal el descuento de **IVA Ley 19.210** en débito?

### 1.8 Hardware y conectividad
- ¿Qué modelos de terminal y cómo conectan (USB, Bluetooth, red local, cloud)?
- El POS es **offline-first**: ¿la integración tolera caídas de internet puntuales?
- Terminal: ¿comodato, alquiler o compra?

### 1.9 Comercial
- Comisiones por tipo de tarjeta (débito/crédito/cuotas), alquiler de terminal, costo de
  integración/certificación, mínimos mensuales.
- Contracargos (chargebacks) y fraude: ¿de quién es la responsabilidad?

**Las dos que destraban todo**: la **1.1** (integrada vs standalone) y la **1.2** (integrar
una vez como SaaS vs certificar comercio por comercio).

---

## Parte 2 — Lo que Fiserv probablemente nos pregunte (con respuestas)

Los técnicos de integración suelen hacer un "discovery" para ver si el sistema encaja.
Preguntas esperables y la respuesta real según nuestra arquitectura.

### 2.1 "¿Cuál es el stack y dónde corre el sistema?"
Monorepo TypeScript. **Backend NestJS (Node)** en **Render**; **PostgreSQL gestionado**
(Supabase) vía Prisma; **frontends React + Vite** en **Vercel**. El punto de venta es una
**PWA web (navegador)**, no una app nativa. Corre en tablet, PC o celular del comercio.

### 2.2 "¿El POS es web o una app Android/iOS nativa?"
**Web (PWA), offline-first.** Guarda la venta local en IndexedDB y sincroniza con un
patrón *outbox*. → **Importante** para ellos: no ejecutamos un SDK Android de smart-POS;
ver Parte 3.

### 2.3 "¿Es para un solo comercio o es una plataforma multi-comercio?"
**Plataforma SaaS multi-tenant.** Cada verdulería es un *tenant* con `tenantId`, aislado
por middleware (AsyncLocalStorage). **Un comercio = un merchant.** Podemos mapear cada
tenant a su merchant/terminal ID de Fiserv.

### 2.4 "¿Tienen backend servidor-a-servidor y pueden recibir webhooks?"
Sí. Tenemos API server-to-server y **endpoints HTTPS públicos** para webhooks/callbacks
(hoy en uso con Mercado Pago). Ej.: `POST /api/public/pagos/...`. Podemos exponer una URL
de notificación para Fiserv.

### 2.5 "¿Cómo manejan hoy los pagos?"
Modelo **pasarela de paso**: el dinero va a la **cuenta del propio comercio**; nosotros
**no custodiamos fondos**. Integración viva con **Mercado Pago** (OAuth por comercio,
confirmación por **webhook idempotente**, token cifrado y auto-renovado). Para Fiserv
replicaríamos ese patrón o el que corresponda.

### 2.6 "¿Almacenan datos de tarjeta (PAN/CVV)?"
**No.** No tocamos ni guardamos datos de tarjeta. Delegamos en pasarela / hosted page /
terminal. Objetivo: quedar **fuera de alcance PCI (idealmente SAQ-A)**. Credenciales y
tokens se guardan **cifrados** (`PAYMENTS_ENC_KEY`).

### 2.7 "¿Cómo registran y concilian cada transacción?"
Cada pago se guarda ligado a la venta (`Sale` + `payments[]`) con su **medio, id de
transacción y autorización**. Podemos consumir **settlement/reportes por API o webhook** y
mostrarlos al comercio en el panel y en la Consola.

### 2.8 "¿Cómo manejan timeouts, reintentos y reversas?"
El POS es **offline-first con outbox** y **claves de idempotencia** (la misma clave de
venta evita duplicados). Ya manejamos reintentos y confirmación diferida; podemos
**consultar estado** antes de reintentar para no cobrar dos veces.

### 2.9 "¿Tienen ambiente de pruebas / staging para homologar?"
Sí. Tenemos **staging** separado del productivo y un **modo demo** (sandbox). Podemos
homologar ahí y entregar logs.

### 2.10 "¿Qué medios y qué volumen esperan?"
Débito y crédito locales (Visa, Master, OCA, Cabal), contactless y QR si aplica. Volumen
inicial **bajo** (etapa temprana), **ticket promedio chico** (verdulería), con crecimiento
por alta de comercios. *(Ajustar con números reales al momento de la charla.)*

### 2.11 "¿Quién es el integrador?"
**Aragon Tech Solutions (ATS)**, Uruguay — proveedor SaaS (POS/ERP) para verdulerías.
*(Tener a mano RUT y datos de contacto técnico.)*

---

## Parte 3 — El punto crítico de compatibilidad ⚠️

El mayor riesgo técnico está en el **cobro presencial integrado**:

- Nuestro POS es una **PWA web**. Un navegador **no puede** manejar con comodidad un
  **pinpad por USB/Bluetooth** ni ejecutar un **SDK Android de smart-POS** (que es como se
  integran muchas terminales en LatAm). WebSerial/WebUSB existen pero son limitados y
  frágiles para producción.
- Por eso, para **presencial** las opciones realistas son, de mejor a peor encaje:
  1. **Terminal "cloud"/API**: le mando el monto por API y mi POS **consulta el resultado**
     (la terminal no necesita hablar directo con el navegador). ✅ Encaja bien.
  2. **QR dinámico**: genero el QR y confirmo por webhook. ✅ Encaja bien.
  3. **Terminal standalone + registro manual**: el cajero cobra en la terminal y marca el
     medio en el POS (sin integración real). ⚠️ Funciona pero no evita doble digitación.
  4. **Pinpad local vía SDK/USB**: ❌ mal encaje con PWA web.
- En cambio, el **cobro online** (tienda) encaja perfecto con su **API REST / hosted page /
  tokenización** — igual que ya hacemos con Mercado Pago.

**Conclusión para la charla**: empujar hacia **API REST (online)** y, para el mostrador,
**terminal cloud/API o QR**. Evitar comprometerse a un SDK nativo de pinpad sin antes
evaluar el esfuerzo (implicaría un agente/app nativa fuera del POS web actual).

---

## Estado en el código

- `apps/api/src/payments/payments.providers.ts`: `FISERV` con `integrado: false`,
  `online: true`, `presencial: false`.
- `apps/web/src/lib/landing.ts`: aparece como **"Próximamente"**.
- Para habilitarlo: implementar su proveedor y poner `integrado: true`.
