# Kit de marketing — Aragon Verdulería (Fase 1)

Material para salir a buscar clientes. Todo lo que afirma está verificado contra el
sistema: sin testimonios ni cifras inventadas.

## Entregables (`entregables/`)

| Archivo | Uso |
|---|---|
| `Volante-A5-Aragon-Verduleria.pdf` | Imprenta: A5 (148 × 210 mm), una cara. Para dejar en el mostrador de cada verdulería. |
| `Volante-A5-Aragon-Verduleria.png` | El mismo volante para mandar por WhatsApp. |
| `Presentacion-Aragon-Verduleria.pdf` | A4, una página, con los 3 planes. Para mandar después del primer contacto o de la demo. |
| `Presentacion-Aragon-Verduleria.png` | La misma presentación como imagen. |
| `Post-1…5-*.png` | Posts de 1080 × 1080 para Instagram, Facebook y estados de WhatsApp. |

El QR del volante y de la presentación abre WhatsApp al **092 331 784** con el mensaje
*"Hola, quiero una demo del sistema para mi verdulería."*

## Guía comercial (`guia/`)

`guia/guia.html` es la guía con mensajes de WhatsApp, guion de visita, objeciones,
guion de video y textos de los posts, cada uno con botón **Copiar**. Está publicada como
página privada en claude.ai; esta es su copia de respaldo (se abre en cualquier navegador).

## Datos que aparecen en el material

Si cambia alguno, hay que actualizar las piezas y regenerarlas:

- Precios: Comercio $1.500 · Pro $2.500 · Full $4.000, por mes, **IVA incluido**, sin permanencia.
- Límites: Comercio 2 usuarios · 1 sucursal · 120 productos; Pro 5 usuarios · 1 sucursal · 1.000 productos; Full ilimitado.
- Contacto: 092 331 784 · aragontechsolutions@gmail.com.
- Sin dirección web (agregarla cuando el dominio esté confirmado).

## Cómo editar y regenerar (`fuentes/`)

Cada pieza es un HTML con la identidad de la marca (`brand.css`: colores de la landing,
Poppins + Inter en local). Se editan los textos en el HTML y se regenera con Chromium:

```bash
# desde la raíz del repo (requiere Playwright con Chromium)
node marketing/fuentes/render.js volante onepager posts
```

Escribe los PDF y PNG en `entregables/`. Cada pieza tiene que entrar en una sola página:
si se agrega texto, revisar que no se corte el pie.

- `assets/mk-*.png`: capturas de los mockups de la landing (`apps/web/src/components/landing/mockups.tsx`) a 3×.
- `assets/qr-wa.svg`: QR generado con [segno](https://pypi.org/project/segno/) a partir de
  `https://wa.me/59892331784?text=…`. Si cambia el número, regenerarlo y verificar que se lea.
- `fonts/`: Poppins e Inter (licencia SIL Open Font License, ver `LICENSE-*.txt`).
