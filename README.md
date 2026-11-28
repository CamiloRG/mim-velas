# MIM casa · Catálogo y ventas en feria

Página web del catálogo de velas de MIM casa, con compra y orden de pago para ferias.
El inventario, los pedidos y el reporte viven en una hoja de Google de MIM.

- `docs/` es la página que se publica (GitHub Pages). Funciona en celular, tableta y computador.
- `google/Codigo.gs` es el script que va dentro de la hoja de Google.
- `test/` tiene una hoja simulada para probar sin tocar la real (`node test/mock-server.js`).

## Modos

En la pestaña **Config** de la hoja, la clave `modo` cambia todo sin tocar la página:

- `catalogo`: solo catálogo. El pedido se envía por WhatsApp, como el catálogo original.
- `feria`: se ve el inventario ("Disponible ya", "Por encargo", "Agotado"), el cliente deja sus datos
  y recibe una orden de pago con número, total y QR. Las velas quedan apartadas mientras paga.

Si la hoja no responde, la página sigue funcionando como catálogo.

## Direcciones útiles

- Catálogo: `https://<usuario>.github.io/mim-velas/`
- Tableta del stand: agrega `?tableta=1` (se limpia sola tras 90 segundos sin uso y no guarda datos del cliente).
- Panel de ventas: agrega `#admin` y entra con el PIN de la hoja.
- Cartel para imprimir con el QR: `cartel.html`.
- Política de datos: `politica.html`.

## Inventario

En la pestaña **Inventario**, la columna `Disponible` es lo que hay en el stand.
Al generarse una orden, las unidades pasan a `Apartadas`; al pagarse, a `Vendidas`; si se anula
o vence sin pago, vuelven a `Disponible`. `Permite encargo = No` impide vender una vela agotada.
`Visible = No` la oculta. El precio de la hoja manda sobre el de la página.

## Cambiar el script

Si se cambia `google/Codigo.gs`: pegarlo en Apps Script y luego
Implementar → Gestionar implementaciones → editar → Versión: nueva → Implementar. La URL no cambia.
`google/Codigo.gs` se genera con `python3 build.py` a partir de `google/Codigo.template.gs` y `catalog.json`.
