// Términos y Condiciones y Política de Privacidad de Aragon Verdulería.
// El texto vive acá (no en el componente) para poder editarlo sin tocar el diseño.
// Enlaces en línea con sintaxis [texto](/ruta).

// --- Datos de la empresa ----------------------------------------------------

/**
 * Identificación del prestador. Completar razón social, RUT y domicilio legal
 * antes de publicar: un campo vacío simplemente no se muestra.
 */
export const EMPRESA = {
  marca: 'Aragon Tech Solutions',
  producto: 'Aragon Verdulería',
  razonSocial: '', // ej. "Aragon Tech Solutions S.A.S." (tal como figura en el RUT)
  rut: '',
  domicilio: '', // domicilio legal
  email: 'aragontechsolutions@gmail.com',
  telefono: '+598 92 331 784',
};

/**
 * Si los precios publicados de los planes incluyen IVA. Cambia el texto de los
 * Términos y la nota de la sección de precios de la landing.
 */
export const PRECIOS_INCLUYEN_IVA = true;

export const NOTA_IVA = PRECIOS_INCLUYEN_IVA ? 'IVA incluido' : 'más IVA';

/** Fecha de la versión vigente de ambos documentos. */
export const LEGAL_ACTUALIZADO = '9 de diciembre de 2026';

function identificacion(): string {
  const partes = [EMPRESA.razonSocial || EMPRESA.marca];
  if (EMPRESA.rut) partes.push(`RUT ${EMPRESA.rut}`);
  if (EMPRESA.domicilio) partes.push(`con domicilio en ${EMPRESA.domicilio}`);
  return partes.join(', ');
}

// --- Estructura -------------------------------------------------------------

/** Un bloque es un párrafo o una lista de viñetas. */
export type LegalBloque = string | { lista: string[] };

export interface LegalSeccion {
  id: string;
  titulo: string;
  bloques: LegalBloque[];
}

export interface LegalDoc {
  ruta: '/terminos' | '/privacidad';
  titulo: string;
  intro: string;
  secciones: LegalSeccion[];
}

// --- Términos y Condiciones -------------------------------------------------

export const TERMINOS: LegalDoc = {
  ruta: '/terminos',
  titulo: 'Términos y Condiciones',
  intro: `Estos términos regulan el uso de ${EMPRESA.producto}, el sistema de gestión para verdulerías de ${EMPRESA.marca}. Al contratar el servicio, crear una cuenta o usarlo, el comercio acepta estos términos.`,
  secciones: [
    {
      id: 'prestador',
      titulo: 'Quién presta el servicio',
      bloques: [
        `El servicio lo presta ${identificacion()} (en adelante, "Aragon"). Contacto: ${EMPRESA.email} · ${EMPRESA.telefono}.`,
        'En estos términos, "Cliente" es el comercio que contrata el servicio; "Usuarios" son las personas a las que el Cliente da acceso (dueños, encargados, cajeros, repartidores, compradores); y "Servicio" es el conjunto de aplicaciones de Aragon Verdulería: panel de administración, punto de venta (caja), aplicaciones de reparto y de compras, tienda online y página del comercio.',
      ],
    },
    {
      id: 'aceptacion',
      titulo: 'Aceptación',
      bloques: [
        'Quien acepta estos términos en nombre de un comercio declara tener facultades para obligarlo. Si el Cliente no está de acuerdo con estos términos, no debe usar el Servicio.',
      ],
    },
    {
      id: 'servicio',
      titulo: 'Qué incluye el Servicio',
      bloques: [
        'El Servicio se ofrece en la nube, por suscripción mensual. Las funciones disponibles dependen del plan contratado y de los complementos (add-ons) que se agreguen.',
        'El punto de venta puede seguir registrando ventas sin conexión a internet y las sincroniza cuando la conexión vuelve. Mientras no haya conexión, solo pueden cobrarse medios que no requieren autorización en línea (por ejemplo, efectivo).',
        'Aragon puede mejorar, cambiar o reemplazar funciones del Servicio. Si un cambio elimina una función esencial del plan contratado, se avisará con anticipación.',
        'El Servicio no incluye equipos (computadoras, tablets, impresoras, balanzas, terminales de cobro ni conexión a internet), salvo acuerdo expreso por escrito.',
      ],
    },
    {
      id: 'cuentas',
      titulo: 'Alta, cuentas y usuarios',
      bloques: [
        'Aragon da de alta al comercio y a sus primeros Usuarios. El Cliente se compromete a brindar datos verdaderos y a mantenerlos actualizados.',
        'Cada Usuario entra con su propio usuario y contraseña. El Cliente es responsable de quiénes tienen acceso, de los permisos que les asigna y de lo que hagan en el Servicio con su cuenta. Las credenciales no deben compartirse.',
        `Si el Cliente detecta un acceso no autorizado debe avisar de inmediato a ${EMPRESA.email}. Aragon puede bloquear temporalmente un acceso ante intentos fallidos repetidos o uso sospechoso.`,
      ],
    },
    {
      id: 'precios',
      titulo: 'Planes, precios y pago',
      bloques: [
        `Los planes vigentes y sus precios se publican en el sitio de Aragon. Los precios están expresados en pesos uruguayos y ${PRECIOS_INCLUYEN_IVA ? 'incluyen IVA' : 'no incluyen IVA, que se agrega en la factura'}.`,
        'La suscripción se factura por mes. La factura de cada período vence el día 10 del mes correspondiente y se paga por los medios que Aragon indique.',
        'Los complementos, como la facturación electrónica, se cobran aparte según lo acordado con el Cliente.',
        'Las promociones (por ejemplo, descuentos para clientes fundadores) se rigen por las condiciones comunicadas al ofrecerlas.',
        'Aragon puede actualizar los precios avisando al Cliente con al menos 30 días de anticipación. Si el Cliente no acepta el nuevo precio, puede cancelar antes de que entre en vigencia.',
      ],
    },
    {
      id: 'impago',
      titulo: 'Falta de pago',
      bloques: [
        'Si una factura no se paga a su vencimiento, Aragon puede suspender el acceso al Servicio hasta que se regularice el pago.',
        'Durante la suspensión los datos del Cliente se conservan. Al registrarse el pago, el acceso se rehabilita.',
      ],
    },
    {
      id: 'baja',
      titulo: 'Duración y cancelación',
      bloques: [
        'La suscripción es mes a mes y no tiene permanencia mínima. El Cliente puede cancelarla en cualquier momento avisando por escrito (correo electrónico o WhatsApp). La baja se hace efectiva al terminar el período ya facturado; no se reintegran fracciones de mes.',
        'Aragon puede dar de baja el Servicio por incumplimiento grave de estos términos, o sin causa avisando con al menos 30 días de anticipación.',
        'Después de la baja, el Cliente tiene 30 días para pedir una copia de sus datos en un formato de uso común (por ejemplo, planilla). Pasado ese plazo los datos se eliminan, salvo los que la ley obligue a conservar.',
      ],
    },
    {
      id: 'fiscal',
      titulo: 'Facturación electrónica y obligaciones fiscales',
      bloques: [
        'Si el Cliente contrata la facturación electrónica, los comprobantes fiscales electrónicos (CFE) se emiten a su nombre a través de un proveedor habilitado por la DGI. El Cliente es el emisor de esos comprobantes.',
        'El Cliente es responsable de su régimen tributario, de que sus datos fiscales sean correctos, de configurar adecuadamente el Servicio y de cumplir sus obligaciones ante la DGI y el BPS. Aragon brinda la herramienta, pero no presta asesoramiento contable ni tributario; recomendamos que el Cliente valide su configuración con su contador.',
        'El "ticket interno" que emite el punto de venta cuando no se usa facturación electrónica no es un comprobante fiscal.',
      ],
    },
    {
      id: 'terceros',
      titulo: 'Medios de pago y servicios de terceros',
      bloques: [
        'El Servicio puede conectarse con servicios de terceros, como Mercado Pago, terminales de cobro con tarjeta, el proveedor de facturación electrónica o WhatsApp. Cada uno se rige por sus propios términos, que el Cliente acepta al usarlo.',
        'El dinero que el Cliente cobra a través de esos servicios se acredita directamente en su propia cuenta. Aragon no recibe ni administra fondos del Cliente.',
        'Aragon no responde por fallas, demoras, comisiones o decisiones de esos terceros.',
      ],
    },
    {
      id: 'uso',
      titulo: 'Uso aceptable',
      bloques: [
        'El Cliente y sus Usuarios se comprometen a no:',
        {
          lista: [
            'usar el Servicio para actividades ilícitas o contrarias a la normativa vigente;',
            'cargar datos personales de terceros sin estar legitimados para hacerlo;',
            'intentar acceder a datos de otros comercios o a partes del sistema para las que no tienen permiso;',
            'copiar, descompilar o hacer ingeniería inversa del software;',
            'revender o ceder el Servicio sin autorización escrita de Aragon;',
            'sobrecargar el Servicio o afectar su seguridad o su funcionamiento.',
          ],
        },
        'El incumplimiento de estas reglas habilita a Aragon a suspender el acceso.',
      ],
    },
    {
      id: 'datos',
      titulo: 'Datos del Cliente',
      bloques: [
        'Los datos que el Cliente carga en el Servicio (productos, precios, stock, compras, ventas, clientes, proveedores) son del Cliente. Aragon los trata únicamente para prestar el Servicio, siguiendo las instrucciones del Cliente.',
        'Aragon puede usar información agregada y anonimizada, que no identifica al Cliente ni a ninguna persona, para mejorar el Servicio.',
        'El tratamiento de datos personales se explica en la [Política de Privacidad](/privacidad), que forma parte de estos términos.',
      ],
    },
    {
      id: 'propiedad',
      titulo: 'Propiedad intelectual',
      bloques: [
        'El software, la marca, los diseños y los contenidos del Servicio pertenecen a Aragon. La suscripción otorga al Cliente una licencia de uso no exclusiva e intransferible, válida mientras la suscripción esté vigente.',
      ],
    },
    {
      id: 'disponibilidad',
      titulo: 'Disponibilidad y soporte',
      bloques: [
        'Aragon hace sus mejores esfuerzos para que el Servicio esté disponible de forma continua, pero puede haber interrupciones por mantenimiento, por fallas de proveedores de infraestructura o de conectividad, o por causas ajenas a Aragon. Siempre que sea posible, el mantenimiento programado se avisa con anticipación.',
        `El soporte se brinda por WhatsApp y correo electrónico (${EMPRESA.email}) en días y horarios hábiles.`,
      ],
    },
    {
      id: 'responsabilidad',
      titulo: 'Limitación de responsabilidad',
      bloques: [
        'En la medida que lo permita la ley, Aragon no responde por lucro cesante, pérdida de ganancias ni daños indirectos; tampoco por errores en los datos que carga el Cliente (por ejemplo, precios o stock) ni por las decisiones comerciales que el Cliente tome a partir de la información del Servicio.',
        'La responsabilidad total de Aragon frente al Cliente se limita al importe que el Cliente pagó por el Servicio durante los 3 meses anteriores al hecho que la origina.',
        'Estas limitaciones no se aplican en caso de dolo o culpa grave.',
      ],
    },
    {
      id: 'demo',
      titulo: 'Cuenta de demostración',
      bloques: [
        'La demo pública usa una verdulería de ejemplo con datos ficticios y se restablece automáticamente después de un período sin uso. No deben cargarse en ella datos reales ni datos personales.',
      ],
    },
    {
      id: 'cambios',
      titulo: 'Cambios en estos términos',
      bloques: [
        'Aragon puede modificar estos términos. Los cambios relevantes se avisan al Cliente con al menos 30 días de anticipación. Si el Cliente sigue usando el Servicio después de esa fecha, se entiende que acepta los nuevos términos; si no los acepta, puede cancelar la suscripción.',
      ],
    },
    {
      id: 'ley',
      titulo: 'Ley aplicable y jurisdicción',
      bloques: [
        'Estos términos se rigen por las leyes de la República Oriental del Uruguay. Cualquier controversia se someterá a los tribunales competentes de la República Oriental del Uruguay.',
      ],
    },
    {
      id: 'contacto',
      titulo: 'Contacto',
      bloques: [
        `Para cualquier consulta sobre estos términos: ${EMPRESA.email} · ${EMPRESA.telefono}.`,
      ],
    },
  ],
};

// --- Política de Privacidad -------------------------------------------------

export const PRIVACIDAD: LegalDoc = {
  ruta: '/privacidad',
  titulo: 'Política de Privacidad',
  intro: `Esta política explica qué datos personales trata ${EMPRESA.marca} al prestar ${EMPRESA.producto}, para qué los usa y cómo podés ejercer tus derechos, conforme a la Ley N.º 18.331 de Protección de Datos Personales y sus normas complementarias.`,
  secciones: [
    {
      id: 'responsable',
      titulo: 'Quién es responsable',
      bloques: [
        `El responsable es ${identificacion()} ("Aragon"). Contacto para temas de privacidad: ${EMPRESA.email} · ${EMPRESA.telefono}.`,
        'Esta política se aplica al sitio de Aragon, al panel de administración, al punto de venta, a las aplicaciones de reparto y de compras, y a las tiendas online y páginas de los comercios que usan el Servicio.',
      ],
    },
    {
      id: 'roles',
      titulo: 'Dos roles distintos',
      bloques: [
        'Aragon trata datos personales en dos calidades diferentes:',
        {
          lista: [
            'Como responsable: los datos de las personas que nos contactan, de los comercios clientes y de sus usuarios, los de facturación de la suscripción y los datos técnicos de uso del Servicio.',
            'Como encargado de tratamiento: los datos que cada comercio carga sobre sus propios clientes, empleados y proveedores, y los que ingresan los compradores en la tienda online del comercio. En estos casos, el responsable es el comercio; Aragon trata esos datos solo para prestarle el Servicio y según sus instrucciones.',
          ],
        },
        'Si compraste en la tienda online de una verdulería o sos cliente de un comercio que usa el Servicio, podés dirigir tus consultas a ese comercio. Aragon colabora con él para atender tu pedido.',
      ],
    },
    {
      id: 'datos',
      titulo: 'Qué datos tratamos',
      bloques: [
        {
          lista: [
            'Contacto comercial: nombre, teléfono, correo electrónico, nombre del comercio y el contenido de tus mensajes cuando nos escribís o pedís una demo.',
            'Cuenta del comercio: razón social, RUT, dirección, régimen fiscal y datos de contacto.',
            'Usuarios: nombre, correo electrónico y rol. Las contraseñas se guardan cifradas de forma irreversible (hash): nadie en Aragon puede verlas.',
            'Uso y dispositivos: fecha y hora de acceso, aplicación utilizada, tipo de dispositivo (computadora, celular o tablet), navegador y dirección IP.',
            'Operación del comercio: productos, precios, stock, compras, ventas y caja.',
            'Clientes del comercio: nombre, cédula o RUT, dirección, teléfono, correo electrónico, historial de compras, saldo de cuenta corriente y puntos de fidelización.',
            'Compradores de la tienda online: nombre, teléfono, correo electrónico, dirección y ubicación de entrega, notas del pedido y, si crean una cuenta, una contraseña guardada cifrada.',
            'Pagos: identificador, estado, importe y medio de cada pago. Los datos de tarjeta los procesan Mercado Pago o la terminal de cobro; Aragon no recibe ni guarda números de tarjeta.',
            'Facturación electrónica: los datos de cada comprobante (receptor e importes) que se envían al proveedor de facturación electrónica y a la DGI.',
          ],
        },
      ],
    },
    {
      id: 'finalidades',
      titulo: 'Para qué los usamos',
      bloques: [
        {
          lista: [
            'Prestar el Servicio y sus funciones.',
            'Gestionar las cuentas, los usuarios y sus permisos.',
            'Facturar y cobrar la suscripción.',
            'Emitir comprobantes fiscales por cuenta del comercio, cuando lo contrata.',
            'Procesar pagos a través de los servicios que el comercio active.',
            'Dar soporte y responder consultas o pedidos de demo.',
            'Proteger la seguridad del Servicio: controlar accesos, detectar usos indebidos y bloquear intentos de acceso sospechosos.',
            'Mejorar el Servicio con estadísticas agregadas que no identifican a nadie.',
            'Enviar avisos sobre el Servicio, como cambios, mantenimientos o vencimientos.',
          ],
        },
        'No vendemos datos personales ni los usamos para publicidad de terceros.',
      ],
    },
    {
      id: 'base',
      titulo: 'Base del tratamiento',
      bloques: [
        'Tratamos los datos con el consentimiento de su titular, para cumplir la relación contractual con el comercio o para cumplir obligaciones legales, por ejemplo tributarias.',
        'Cuando un comercio carga datos de sus clientes, empleados o proveedores, es el comercio quien debe contar con la legitimación necesaria y quien debe informarles el tratamiento.',
      ],
    },
    {
      id: 'terceros',
      titulo: 'Con quién compartimos datos',
      bloques: [
        'Solo con proveedores que necesitamos para prestar el Servicio y que se comprometen a protegerlos:',
        {
          lista: [
            'Infraestructura en la nube: Supabase (base de datos y autenticación), Render (servidores de la aplicación) y Vercel (publicación de las aplicaciones web).',
            'El proveedor de facturación electrónica habilitado y la DGI, cuando el comercio usa facturación electrónica.',
            'Mercado Pago, cuando el comercio lo activa como medio de cobro.',
            'WhatsApp (Meta), cuando nos escribís por ese canal.',
            'OpenStreetMap, que provee los mapas de la tienda online y de la página del comercio: al ver un mapa, tu navegador le solicita las imágenes y comparte tu dirección IP.',
            'Google Fonts, que provee las tipografías del sitio: al cargarlas, tu navegador comparte tu dirección IP con Google.',
          ],
        },
        'También podemos comunicar datos a autoridades cuando una ley o una orden judicial lo exija.',
      ],
    },
    {
      id: 'internacional',
      titulo: 'Transferencia internacional',
      bloques: [
        'Algunos de estos proveedores pueden almacenar o procesar datos en servidores fuera de Uruguay, por ejemplo en Estados Unidos. Estas transferencias se realizan conforme al artículo 23 de la Ley N.º 18.331 y su reglamentación, con proveedores que asumen obligaciones de seguridad y confidencialidad.',
      ],
    },
    {
      id: 'conservacion',
      titulo: 'Cuánto tiempo los conservamos',
      bloques: [
        {
          lista: [
            'Datos de la cuenta y de la operación del comercio: mientras la suscripción esté vigente y hasta 30 días después de la baja, para que el comercio pueda pedir una copia. Luego se eliminan.',
            'Información que la ley obliga a conservar, como los comprobantes fiscales: durante los plazos que establece la normativa.',
            'Datos de contacto comercial de quienes no son clientes: hasta 2 años desde el último contacto, o hasta que pidas su eliminación.',
          ],
        },
      ],
    },
    {
      id: 'seguridad',
      titulo: 'Seguridad',
      bloques: [
        'Aplicamos medidas técnicas y organizativas para proteger los datos:',
        {
          lista: [
            'conexión cifrada (HTTPS) en todas las aplicaciones;',
            'contraseñas guardadas con cifrado irreversible y credenciales de servicios de terceros guardadas cifradas;',
            'acceso con usuario propio y permisos según el rol de cada persona;',
            'separación de los datos de cada comercio;',
            'bloqueo de accesos ante intentos fallidos repetidos y registro de actividad.',
          ],
        },
        'Si ocurriera un incidente de seguridad que afecte datos personales, lo comunicaremos a las personas afectadas y a la autoridad de control, según lo exige la normativa vigente.',
      ],
    },
    {
      id: 'dispositivo',
      titulo: 'Datos guardados en tu dispositivo',
      bloques: [
        'Para funcionar sin internet, el punto de venta guarda en el navegador del dispositivo el catálogo y las ventas pendientes de sincronizar. Las aplicaciones también guardan la sesión iniciada en el almacenamiento local del navegador.',
        'En equipos compartidos, recomendamos cerrar sesión al terminar.',
        'El sitio no usa cookies publicitarias ni herramientas de analítica de terceros.',
      ],
    },
    {
      id: 'derechos',
      titulo: 'Tus derechos',
      bloques: [
        'Podés solicitar el acceso, la rectificación, la actualización, la inclusión o la supresión de tus datos personales.',
        `Para hacerlo, escribinos a ${EMPRESA.email} indicando tu nombre, tu número de documento y qué querés solicitar. Responderemos dentro de los plazos que establece la Ley N.º 18.331. Si tus datos los cargó un comercio, también podés dirigirte directamente a él.`,
        'Si considerás que no atendimos tu solicitud correctamente, podés presentar una denuncia ante la Unidad Reguladora y de Control de Datos Personales (URCDP).',
      ],
    },
    {
      id: 'menores',
      titulo: 'Menores de edad',
      bloques: [
        'El Servicio está dirigido a comercios y a personas mayores de 18 años. No recolectamos intencionalmente datos de menores de edad.',
      ],
    },
    {
      id: 'cambios',
      titulo: 'Cambios en esta política',
      bloques: [
        'Podemos actualizar esta política. La fecha de la versión vigente figura al inicio de esta página, y los cambios relevantes se avisan a los comercios clientes.',
      ],
    },
    {
      id: 'contacto',
      titulo: 'Contacto',
      bloques: [
        `Para consultas sobre privacidad: ${EMPRESA.email} · ${EMPRESA.telefono}. Ver también los [Términos y Condiciones](/terminos).`,
      ],
    },
  ],
};
