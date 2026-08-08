# Huellas Material Optimizer — plan de implementación

## Arquitectura

- React + TypeScript + Vite, sin backend.
- `src/lib/` contiene funciones puras y no conoce React ni el DOM.
- `src/types.ts` define los modelos compartidos para pliegos, rollos, máquinas, presets y resultados.
- `src/components/` contiene los formularios, vistas SVG, resultados y tablas de comparación.
- `src/storage.ts` encapsula `localStorage` para presets e historial.
- La impresión usa `@media print`; CSV se genera en el navegador.

## Fases

1. Motor: geometría en milímetros, optimizador de pliegos, optimizador de rollos, peso, costo, fibra, validaciones y pruebas.
2. Interfaz de papel: formulario, montaje SVG, indicadores y advertencias.
3. Interfaz de rollos: cálculo, banda SVG, costos y metros restantes.
4. Comparador: reutiliza `optimizeSheet` para todos los formatos.
5. Presets, historial, reporte imprimible y CSV.
6. Typecheck, tests y build.

## Supuestos del MVP

- Un producto rectangular idéntico por pliego o por rollo.
- Las piezas se modelan como rectángulos con sangrado incluido.
- La pinza se suma al margen superior, porque representa la franja no imprimible de entrada del pliego.
- Cuando la fibra del material es desconocida, no restringe la orientación.
- “Respetar fibra” valida la orientación de la pieza; si el producto pide una dirección incompatible, el resultado lo informa como advertencia.
- La merma porcentual se aplica sobre los pliegos o metros matemáticamente necesarios y se redondea hacia arriba; la merma fija se suma como unidades enteras.
- El optimizador devuelve el mejor montaje encontrado por bandas ortogonales, no garantiza un óptimo global para nesting general.

## Fórmulas

- Todo cálculo geométrico usa milímetros enteros o decimales controlados.
- `usableWidth = sheetWidth - leftMargin - rightMargin`.
- `usableHeight = sheetHeight - topMargin - bottomMargin - gripper`.
- `productionWidth = finishedWidth + bleedLeft + bleedRight`.
- `productionHeight = finishedHeight + bleedTop + bleedBottom`.
- `countX = floor((usableWidth + gapX) / (productionWidth + gapX))`.
- `countY = floor((usableHeight + gapY) / (productionHeight + gapY))`.
- Peso: `área m² × gramaje × pliegos / 1000`.
- Rollo: `filas = ceil(cantidad / piezasPorFila)` y `metros = (leader + filas × alto + (filas - 1) × gapY + trailer) / 1000`.

## Estrategia del optimizador

Se evalúan, de forma determinista: todas las piezas a 0°, todas a 90°, bandas horizontales mixtas y bandas verticales mixtas. Los candidatos se comparan por piezas, aprovechamiento, desperdicio, complejidad y orientación permitida. La vista SVG representa las piezas elegidas y sus sobrantes.

## Limitaciones y evolución

El MVP no implementa múltiples productos, formas irregulares, panelización, inventario, laminación, API, usuarios ni sincronización. La capa de dominio queda separada para poder añadir búsqueda exhaustiva, branch-and-bound, nesting irregular, cotizaciones y órdenes de producción en versiones posteriores.
