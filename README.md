# Atmosfera Café · Ordena y recoge

Landing page donde los clientes ordenan su café para recoger. El pago se hace en tienda al recoger.

Es un sitio estático (HTML, CSS y JavaScript, sin dependencias ni compilación), así que se puede publicar en cualquier hosting estático (GitHub Pages, Netlify, Cloudflare Pages…).

## Cómo verlo en tu computadora

```bash
python3 -m http.server 8000
# abre http://localhost:8000
```

## Cómo llegan los pedidos

Al enviar el pedido se abre WhatsApp con un mensaje listo (código de pedido, nombre, teléfono, hora de recogida, artículos, total y notas) dirigido al número del café. El cliente solo toca "Enviar".

## Identidad ("Línea continua")

- **Logotipo:** símbolo oficial + "Atmosfera" en Playfair Display, con la línea "Café · Para recoger" en Jost.
- **Tipografías:** Playfair Display (títulos), Jost (etiquetas y botones), Montserrat (texto).
- **Colores:** Grafito `#1F2321`, Hueso `#F3F2EC`, Salvia `#7C8B6F` (texto de acento `#586A4C`), Avena `#C9B79C`.

Los colores y tipografías están como variables al inicio de `css/styles.css`.

## Recursos visuales

Las ilustraciones (`assets/ill/`), la foto del café (`assets/cafe-hacienda.webp`) y el logo (`assets/logo.svg`) salen del documento de marca "Atmósfera Café" (PDF hecho en Canva) y de la imagen oficial del logo.

## Qué editar

Todo el contenido está en [`js/data.js`](js/data.js):

- `CAFE.whatsapp`: número que recibe los pedidos (**provisional**).
- `CAFE.address` y `CAFE.hours`: dirección y horario (**provisionales**).
- `SIZES`: precios de los cafés por tamaño ($5 / $8 / $10).
- `COFFEES` y `PASTRIES`: menú. Los precios de los pastries vienen del PDF y están por confirmar.

## Pendiente

- Dirección, horario y número de WhatsApp.
- Merch: la sección está como "Próximamente".
- Confirmar precios de los pastries y las descripciones de los cafés.
