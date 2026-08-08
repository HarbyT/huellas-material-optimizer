import type { LayoutCandidate, LayoutPiece, SheetInput, SheetOptimizationResult } from '../types';
import { areaM2, calculateCost, calculateFinishedWeight, calculateSheetWeight, safeCeil, safeFloor, validateFinitePositive } from './calculations';
import { allowedOrientations } from './grain';

function dims(input: SheetInput) {
  return { w: input.finishedWidth + input.bleed.left + input.bleed.right, h: input.finishedHeight + input.bleed.top + input.bleed.bottom };
}

function grid(input: SheetInput, w: number, h: number, rotation: 0 | 90, xOffset = 0, yOffset = 0, maxWidth = Infinity, maxHeight = Infinity): LayoutCandidate {
  const cols = safeFloor((maxWidth + input.gaps.x) / (w + input.gaps.x));
  const rows = safeFloor((maxHeight + input.gaps.y) / (h + input.gaps.y));
  const piecesPerSheet = cols * rows;
  const layout: LayoutPiece[] = [];
  for (let row = 0; row < rows; row += 1) for (let col = 0; col < cols; col += 1) {
    layout.push({ id: layout.length + 1, x: xOffset + col * (w + input.gaps.x), y: yOffset + row * (h + input.gaps.y), width: w, height: h, rotation });
  }
  return { orientation0Count: rotation === 0 ? piecesPerSheet : 0, orientation90Count: rotation === 90 ? piecesPerSheet : 0, piecesPerSheet, usedArea: piecesPerSheet * w * h, complexity: 1, strategy: rotation === 0 ? 'Todas a 0°' : 'Todas a 90°', layout };
}

function mixedHorizontal(input: SheetInput, d: { w: number; h: number }, availableWidth: number, availableHeight: number, rows0: number): LayoutCandidate {
  const cols0 = safeFloor((availableWidth + input.gaps.x) / (d.w + input.gaps.x));
  const usedH0 = rows0 ? rows0 * d.h + (rows0 - 1) * input.gaps.y : 0;
  const remainingY = rows0 ? usedH0 + input.gaps.y : 0;
  const rows90 = safeFloor((availableHeight - remainingY + input.gaps.y) / (d.w + input.gaps.y));
  const cols90 = safeFloor((availableWidth + input.gaps.x) / (d.h + input.gaps.x));
  const layout: LayoutPiece[] = [];
  for (let r = 0; r < rows0; r += 1) for (let c = 0; c < cols0; c += 1) layout.push({ id: layout.length + 1, x: c * (d.w + input.gaps.x), y: r * (d.h + input.gaps.y), width: d.w, height: d.h, rotation: 0 });
  for (let r = 0; r < rows90; r += 1) for (let c = 0; c < cols90; c += 1) layout.push({ id: layout.length + 1, x: c * (d.h + input.gaps.x), y: remainingY + r * (d.w + input.gaps.y), width: d.h, height: d.w, rotation: 90 });
  return { orientation0Count: rows0 * cols0, orientation90Count: rows90 * cols90, piecesPerSheet: layout.length, usedArea: layout.length * d.w * d.h, complexity: rows0 && rows90 ? 2 : 1, strategy: 'Bandas horizontales mixtas', layout };
}

function mixedVertical(input: SheetInput, d: { w: number; h: number }, availableWidth: number, availableHeight: number, cols0: number): LayoutCandidate {
  const rows0 = safeFloor((availableHeight + input.gaps.y) / (d.h + input.gaps.y));
  const usedW0 = cols0 ? cols0 * d.w + (cols0 - 1) * input.gaps.x : 0;
  const remainingX = cols0 ? usedW0 + input.gaps.x : 0;
  const cols90 = safeFloor((availableWidth - remainingX + input.gaps.x) / (d.h + input.gaps.x));
  const rows90 = safeFloor((availableHeight + input.gaps.y) / (d.w + input.gaps.y));
  const layout: LayoutPiece[] = [];
  for (let c = 0; c < cols0; c += 1) for (let r = 0; r < rows0; r += 1) layout.push({ id: layout.length + 1, x: c * (d.w + input.gaps.x), y: r * (d.h + input.gaps.y), width: d.w, height: d.h, rotation: 0 });
  for (let c = 0; c < cols90; c += 1) for (let r = 0; r < rows90; r += 1) layout.push({ id: layout.length + 1, x: remainingX + c * (d.h + input.gaps.x), y: r * (d.w + input.gaps.y), width: d.h, height: d.w, rotation: 90 });
  return { orientation0Count: cols0 * rows0, orientation90Count: cols90 * rows90, piecesPerSheet: layout.length, usedArea: layout.length * d.w * d.h, complexity: cols0 && cols90 ? 2 : 1, strategy: 'Bandas verticales mixtas', layout };
}

function translate(candidate: LayoutCandidate, x: number, y: number): LayoutCandidate {
  return { ...candidate, layout: candidate.layout.map((piece) => ({ ...piece, x: piece.x + x, y: piece.y + y })) };
}

function compare(a: LayoutCandidate, b: LayoutCandidate) {
  const utilizationA = a.usedArea; const utilizationB = b.usedArea;
  return a.piecesPerSheet - b.piecesPerSheet || utilizationA - utilizationB || b.complexity - a.complexity;
}

function candidateKey(candidate: LayoutCandidate) {
  return [
    candidate.strategy,
    candidate.orientation0Count,
    candidate.orientation90Count,
    candidate.layout.map((piece) => `${piece.x},${piece.y},${piece.width},${piece.height}`).join(';'),
  ].join('|');
}

function emptySheetResult(
  input: SheetInput,
  availableWidth: number,
  availableHeight: number,
  warnings: string[],
): SheetOptimizationResult {
  const safeSheetWidth = Number.isFinite(input.sheetWidth) && input.sheetWidth > 0 ? input.sheetWidth : 0;
  const safeSheetHeight = Number.isFinite(input.sheetHeight) && input.sheetHeight > 0 ? input.sheetHeight : 0;
  const sheetArea = safeSheetWidth * safeSheetHeight;
  const usableArea = Number.isFinite(availableWidth) && Number.isFinite(availableHeight)
    ? Math.max(0, availableWidth * availableHeight)
    : 0;
  const machineCompatible = input.machine
    ? safeSheetWidth <= input.machine.maxWidth && safeSheetHeight <= input.machine.maxHeight
    : undefined;
  return {
    piecesPerSheet: 0,
    orientation0Count: 0,
    orientation90Count: 0,
    sheetsRequired: 0,
    recommendedSheets: 0,
    productionCapacity: 0,
    overrun: 0,
    utilizationPercent: 0,
    wastePercent: 0,
    sheetArea,
    usableArea,
    usedArea: 0,
    wasteArea: sheetArea,
    weightPerSheetKg: Math.max(0, calculateSheetWeight(input, 1)),
    totalWeightKg: 0,
    finishedWeightKg: Math.max(0, calculateFinishedWeight(input, Math.max(0, input.quantity))),
    materialCost: calculateCost(input.pricePerSheet, 0, 0)?.total,
    wasteCost: calculateCost(input.pricePerSheet, 0, 0)?.waste,
    costPerFinishedUnit: undefined,
    layout: [],
    strategy: 'Sin montaje',
    warnings,
    machineCompatible,
    alternatives: [],
  };
}

export function optimizeSheet(input: SheetInput): SheetOptimizationResult {
  const values = { sheetWidth: input.sheetWidth, sheetHeight: input.sheetHeight, finishedWidth: input.finishedWidth, finishedHeight: input.finishedHeight, quantity: input.quantity, grammage: input.grammage };
  const errors = validateFinitePositive(values, ['quantity']);
  const d = dims(input);
  const availableWidth = input.sheetWidth - input.margins.left - input.margins.right;
  const availableHeight = input.sheetHeight - input.margins.top - input.margins.bottom - input.margins.gripper;
  const warnings = [...errors];
  const nonNegativeSettings = [
    ...Object.values(input.bleed),
    ...Object.values(input.gaps),
    ...Object.values(input.margins),
  ].every((value) => Number.isFinite(value) && value >= 0);
  const validGeometry = [
    input.sheetWidth,
    input.sheetHeight,
    input.finishedWidth,
    input.finishedHeight,
    d.w,
    d.h,
    availableWidth,
    availableHeight,
  ].every((value) => Number.isFinite(value) && value > 0);
  if (!nonNegativeSettings || !validGeometry) {
    warnings.push('Completa las medidas con valores mayores que cero para generar el montaje.');
    return emptySheetResult(input, availableWidth, availableHeight, warnings);
  }
  if (availableWidth <= 0 || availableHeight <= 0) warnings.push('Los márgenes y la pinza consumen el área completa del pliego.');
  const fitsNormal = d.w <= availableWidth && d.h <= availableHeight;
  const fitsRotated = d.h <= availableWidth && d.w <= availableHeight;
  if (!fitsNormal && !fitsRotated) warnings.push('La pieza con sangrado no cabe dentro del área útil del pliego.');
  const grain = allowedOrientations(input);
  if (grain.warning) warnings.push(grain.warning);
  const candidates: LayoutCandidate[] = [];
  if (grain.zero && input.orientation !== 'grain') candidates.push(grid(input, d.w, d.h, 0, input.margins.left, input.margins.top + input.margins.gripper, availableWidth, availableHeight));
  if (grain.ninety && input.orientation !== 'no-rotate' && input.orientation !== 'grain') candidates.push(grid(input, d.h, d.w, 90, input.margins.left, input.margins.top + input.margins.gripper, availableWidth, availableHeight));
  if (grain.zero && grain.ninety && input.orientation !== 'no-rotate') {
    const maxRows = safeFloor((availableHeight + input.gaps.y) / (d.h + input.gaps.y));
    for (let rows = 1; rows <= maxRows; rows += 1) candidates.push(translate(mixedHorizontal(input, d, availableWidth, availableHeight, rows), input.margins.left, input.margins.top + input.margins.gripper));
    const maxCols = safeFloor((availableWidth + input.gaps.x) / (d.w + input.gaps.x));
    for (let cols = 1; cols <= maxCols; cols += 1) candidates.push(translate(mixedVertical(input, d, availableWidth, availableHeight, cols), input.margins.left, input.margins.top + input.margins.gripper));
  }
  if (input.orientation === 'grain') {
    if (grain.zero) candidates.push(grid(input, d.w, d.h, 0, input.margins.left, input.margins.top + input.margins.gripper, availableWidth, availableHeight));
    if (grain.ninety) candidates.push(grid(input, d.h, d.w, 90, input.margins.left, input.margins.top + input.margins.gripper, availableWidth, availableHeight));
  }
  const rankedCandidates = candidates
    .sort((a, b) => compare(b, a))
    .filter((candidate, index, all) => all.findIndex((other) => candidateKey(other) === candidateKey(candidate)) === index);
  const best = rankedCandidates[0] ?? { orientation0Count: 0, orientation90Count: 0, piecesPerSheet: 0, usedArea: 0, complexity: 99, strategy: 'Sin montaje', layout: [] };
  const sheetArea = input.sheetWidth * input.sheetHeight;
  const usableArea = Math.max(0, availableWidth * availableHeight);
  const sheetsRequired = input.quantity > 0 && best.piecesPerSheet > 0 ? safeCeil(input.quantity / best.piecesPerSheet) : 0;
  const recommendedSheets = Math.max(sheetsRequired, Math.ceil(sheetsRequired * (1 + input.wastePercent / 100)) + Math.max(0, Math.floor(input.wasteSheets)));
  const overrun = Math.max(0, recommendedSheets * best.piecesPerSheet - input.quantity);
  const usedArea = best.usedArea;
  const wasteArea = Math.max(0, sheetArea - usedArea);
  const cost = calculateCost(input.pricePerSheet, recommendedSheets, Math.max(0, recommendedSheets - sheetsRequired));
  const weightPerSheetKg = calculateSheetWeight(input, 1);
  const machineCompatible = input.machine ? input.sheetWidth <= input.machine.maxWidth && input.sheetHeight <= input.machine.maxHeight : undefined;
  if (machineCompatible === false) warnings.push(`Este montaje de ${input.sheetWidth} × ${input.sheetHeight} mm no cabe en la máquina seleccionada.`);
  const alternatives = rankedCandidates.slice(0, 6).map((candidate) => ({
    piecesPerSheet: candidate.piecesPerSheet,
    orientation0Count: candidate.orientation0Count,
    orientation90Count: candidate.orientation90Count,
    usedArea: candidate.usedArea,
    utilizationPercent: sheetArea ? (candidate.usedArea / sheetArea) * 100 : 0,
    wastePercent: sheetArea ? (Math.max(0, sheetArea - candidate.usedArea) / sheetArea) * 100 : 0,
    strategy: candidate.strategy,
    layout: candidate.layout,
  }));
  return { piecesPerSheet: best.piecesPerSheet, orientation0Count: best.orientation0Count, orientation90Count: best.orientation90Count, sheetsRequired, recommendedSheets, productionCapacity: best.piecesPerSheet * recommendedSheets, overrun, utilizationPercent: sheetArea ? (usedArea / sheetArea) * 100 : 0, wastePercent: sheetArea ? (wasteArea / sheetArea) * 100 : 0, sheetArea, usableArea, usedArea, wasteArea, weightPerSheetKg, totalWeightKg: calculateSheetWeight(input, recommendedSheets), finishedWeightKg: calculateFinishedWeight(input, input.quantity), materialCost: cost?.total, wasteCost: cost?.waste, costPerFinishedUnit: cost ? cost.total / Math.max(1, input.quantity) : undefined, layout: best.layout, strategy: best.strategy, warnings, machineCompatible, alternatives };
}
