# Huellas Material Optimizer

Calculadora web local para aprovechamiento de papel, pliegos, cartón, vinilo y otros materiales planos o en rollo. Está pensada para cotización, preprensa y producción, y no requiere backend.

## Ejecutar

```bash
npm install
npm run dev
```

Validaciones de entrega:

```bash
npm run typecheck
npm test
npm run build
```

El proyecto queda listo para desplegar como sitio estático en Vercel, Netlify o cualquier servidor que publique `dist/`.

## Flujo GitHub + Vercel

1. Crear un repositorio vacÃ­o en GitHub.
2. Desde la raÃ­z del proyecto:

```bash
git init
git add .
git commit -m "feat: initial Huellas Material Optimizer MVP"
git branch -M main
git remote add origin https://github.com/USUARIO/REPOSITORIO.git
git push -u origin main
```

3. En Vercel seleccionar **Add New Project**, importar el repositorio y mantener la configuraciÃ³n detectada por `vercel.json`.
4. Vercel ejecutarÃ¡ `npm ci`, `npm run build` y publicarÃ¡ `dist/`. Cada push a `main` genera un nuevo despliegue; cada pull request obtiene un preview.

El workflow `.github/workflows/ci.yml` ejecuta los mismos controles antes de aceptar cambios: typecheck, tests y build. `.nvmrc` fija Node 20.10.0 para desarrollo local y CI.

## Funcionalidades MVP

- Calculadora de pliegos con sangrado, separación, márgenes, pinza, rotación y sentido de fibra.
- Optimizador determinista de bandas horizontales y verticales, incluidas combinaciones mixtas.
- Peso por pliego, peso comprado, peso teórico del producto, merma y costos.
- Preview SVG con piezas numeradas, piezas rotadas, márgenes, sobrantes, medidas y flecha de fibra.
- Calculadora de rollos con líder, tráiler, ancho imprimible, rotación, desperdicio, costo y metros restantes.
- Comparación de formatos reutilizando el mismo motor de pliegos.
- Presets de material e historial local mediante `localStorage`.
- Reporte imprimible mediante `window.print()` y exportación CSV.

La convenciÃ³n geomÃ©trica de la banda SVG estÃ¡ documentada en [`docs/ROLL_PREVIEW.md`](docs/ROLL_PREVIEW.md).

## Arquitectura

- `src/types.ts`: modelos de dominio.
- `src/lib/sheetOptimizer.ts`: motor puro de pliegos.
- `src/lib/rollOptimizer.ts`: motor puro de rollos.
- `src/lib/calculations.ts`: peso, área, desperdicio, requisitos y validaciones numéricas.
- `src/lib/grain.ts`: reglas de sentido de fibra.
- `src/lib/comparison.ts`: compatibilidad de máquina y comparación de formatos.
- `src/lib/storage.ts`: persistencia local.
- `src/App.tsx`: interfaz y composición de la aplicación.
- `src/styles.css`: sistema visual responsive y estilos de impresión.

La lógica matemática no depende de React, SVG, el DOM ni servicios externos. Puede reutilizarse desde una API, un cotizador, Excel o una aplicación móvil.

## Fórmulas principales

Todos los datos geométricos se convierten y calculan en milímetros.

```text
usableWidth  = sheetWidth - leftMargin - rightMargin
usableHeight = sheetHeight - topMargin - bottomMargin - gripper
productionWidth  = finishedWidth + bleedLeft + bleedRight
productionHeight = finishedHeight + bleedTop + bleedBottom
countX = floor((usableWidth + gapX) / (productionWidth + gapX))
countY = floor((usableHeight + gapY) / (productionHeight + gapY))
weightKg = sheetAreaM2 × grammage × numberOfSheets / 1000
```

Para rollos:

```text
piecesPerRow = floor((printableWidth + gapX) / (itemWidth + gapX))
rows = ceil(quantity / piecesPerRow)
consumedLength = leader + rows × itemHeight
                 + (rows - 1) × gapY + trailer
```

La merma porcentual se aplica al consumo matemático y se redondea hacia arriba; la merma fija se suma como unidades enteras. Los pliegos matemáticos y los recomendados se muestran separados.

## Sentido de fibra

“Respetar fibra” no equivale a girar la pieza indiscriminadamente. El motor conoce la dirección de fibra del material y la dirección requerida por el producto. Solo deja pasar las orientaciones compatibles cuando esta restricción está activa. Cuando la fibra es desconocida, no restringe la optimización.

## Presets y máquinas

Los materiales guardados desde la interfaz se almacenan en `localStorage` bajo `huellas-materials`. El modelo admite nombre, categoría, tamaño, gramaje, fibra, costo y proveedor. Las máquinas usan el modelo `MachinePreset`, con dimensiones máximas, área imprimible, pinza y margen lateral; si el montaje excede la máquina seleccionada, se muestra una advertencia sin bloquear el cálculo.

## Optimización y limitaciones conocidas

El MVP usa una heurística determinista de bandas para piezas rectangulares idénticas. Evalúa 0°, 90°, bandas horizontales mixtas y bandas verticales mixtas. “Mejor montaje encontrado” no significa óptimo matemático global para el problema general de nesting.

Quedan preparados para V2: múltiples productos por pliego, nesting irregular, búsqueda exhaustiva, branch-and-bound, panelización, laminación, inventario, cálculo de rollo restante por diámetro y espesor, cotizaciones, órdenes de producción, API, usuarios y sincronización en nube.

## Pruebas

El caso de regresión obligatorio está en `src/lib/sheetOptimizer.test.ts`:

- pliego 580 × 880 mm;
- pieza 260 × 190 mm;
- 150 g/m²;
- separación y márgenes en cero;
- 9 piezas por pliego;
- 87.11% de aprovechamiento;
- 11 pliegos para 99 piezas;
- aproximadamente 0.8422 kg de peso material.

También se cubren rollos, separación, márgenes, piezas que no caben, fibra, costos auxiliares y compatibilidad de máquina.
