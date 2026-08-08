# Convención visual del montaje de rollos

La vista del rollo usa una convención vertical:

- La banda exterior es el ancho físico total del rollo.
- Los márgenes izquierdo y derecho se dibujan a ambos lados de la zona imprimible.
- La zona punteada queda centrada y corresponde al ancho imprimible efectivo (`printableWidth - marginLeft - marginRight`).
- El material de arranque (`leader`) aparece como una franja superior.
- El material final (`trailer`) aparece como una franja inferior.
- Cada pieza usa las coordenadas reales que entrega `optimizeRoll`, por lo que respeta filas, separación, orientación y sangrado.
- Las líneas punteadas horizontales representan cortes/separaciones de fila; no son piezas adicionales ni espacios arbitrarios.
- Si una fila combina orientaciones, el resultado se identifica como `Montaje mixto` y muestra el patrón, por ejemplo `1N + 1R`.
- El largo completo se escala verticalmente para caber en la tarjeta; esta compresión es solo visual y no altera ningún cálculo.

El motor sigue trabajando exclusivamente en milímetros. El preview es una representación SVG, por lo que conserva nitidez al imprimir el reporte.
