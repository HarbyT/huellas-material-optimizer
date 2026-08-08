import type {
  RollInput,
  RollLayoutPiece,
  RollOptimizationResult,
} from "../types";
import {
  areaM2,
  safeCeil,
  safeFloor,
  validateFinitePositive,
} from "./calculations";

interface RowPattern {
  normal: number;
  rotated: number;
  pieces: number;
  width: number;
  height: number;
}
interface RowPlan {
  cost: number;
  widthWaste: number;
  rows: RowPattern[];
}

function emptyRollResult(input: RollInput, warnings: string[]): RollOptimizationResult {
  return {
    piecesPerRow: 0,
    rows: 0,
    rotation: 0,
    linearMeters: 0,
    recommendedLinearMeters: 0,
    materialArea: 0,
    purchasedArea: 0,
    printedArea: 0,
    wasteArea: 0,
    utilizationPercent: 0,
    wastePercent: 0,
    remainingLength: Math.max(0, input.availableLength) / 1000,
    materialCost: undefined,
    costPerPiece: undefined,
    layout: [],
    warnings,
    panelizationRequired: true,
    mixedOrientation: false,
    rowPattern: [],
  };
}

function buildPatterns(
  input: RollInput,
  itemWidth: number,
  itemHeight: number,
): RowPattern[] {
  const printableWidth =
    input.printableWidth - input.marginLeft - input.marginRight;
  if (printableWidth <= 0 || itemWidth <= 0 || itemHeight <= 0) return [];
  const maxNormal = safeFloor(
    (printableWidth + input.gaps.x) / (itemWidth + input.gaps.x),
  );
  const maxRotated = input.allowRotation
    ? safeFloor((printableWidth + input.gaps.x) / (itemHeight + input.gaps.x))
    : 0;
  const patterns: RowPattern[] = [];
  for (let normal = 0; normal <= maxNormal; normal += 1) {
    for (let rotated = 0; rotated <= maxRotated; rotated += 1) {
      const pieces = normal + rotated;
      if (pieces === 0) continue;
      const width =
        normal * itemWidth + rotated * itemHeight + (pieces - 1) * input.gaps.x;
      if (width <= printableWidth + 1e-9)
        patterns.push({
          normal,
          rotated,
          pieces,
          width,
          height: Math.max(normal ? itemHeight : 0, rotated ? itemWidth : 0),
        });
    }
  }
  return patterns.sort(
    (a, b) => b.pieces - a.pieces || a.height - b.height || b.width - a.width,
  );
}

function chooseRowPlan(
  input: RollInput,
  itemWidth: number,
  itemHeight: number,
  quantity: number,
): RowPlan | undefined {
  const patterns = buildPatterns(input, itemWidth, itemHeight);
  const printableWidth =
    input.printableWidth - input.marginLeft - input.marginRight;
  const dp: Array<RowPlan | undefined> = Array.from(
    { length: quantity + 1 },
    () => undefined,
  );
  dp[0] = { cost: 0, widthWaste: 0, rows: [] };
  for (let placed = 0; placed <= quantity; placed += 1) {
    const current = dp[placed];
    if (!current) continue;
    for (const pattern of patterns) {
      if (placed + pattern.pieces > quantity) continue;
      const nextPlaced = placed + pattern.pieces;
      const next: RowPlan = {
        cost: current.cost + pattern.height + input.gaps.y,
        widthWaste: current.widthWaste + printableWidth - pattern.width,
        rows: [...current.rows, pattern],
      };
      const existing = dp[nextPlaced];
      if (
        !existing ||
        next.cost < existing.cost - 1e-9 ||
        (Math.abs(next.cost - existing.cost) < 1e-9 &&
          (next.widthWaste < existing.widthWaste - 1e-9 ||
            (Math.abs(next.widthWaste - existing.widthWaste) < 1e-9 &&
              next.rows.length < existing.rows.length)))
      )
        dp[nextPlaced] = next;
    }
  }
  return dp[quantity];
}

export function optimizeRoll(input: RollInput): RollOptimizationResult {
  const errors = validateFinitePositive(
    {
      rollWidth: input.rollWidth,
      availableLength: input.availableLength,
      printableWidth: input.printableWidth,
      itemWidth: input.itemWidth,
      itemHeight: input.itemHeight,
      quantity: input.quantity,
    },
    ["quantity"],
  );
  const itemW = input.itemWidth + input.bleed.left + input.bleed.right;
  const itemH = input.itemHeight + input.bleed.top + input.bleed.bottom;
  const printableWidth =
    input.printableWidth - input.marginLeft - input.marginRight;
  const warnings = [...errors];
  const nonNegativeSettings = [
    ...Object.values(input.bleed),
    ...Object.values(input.gaps),
    input.marginLeft,
    input.marginRight,
    input.leader,
    input.trailer,
  ].every((value) => Number.isFinite(value) && value >= 0);
  const validGeometry = [
    input.rollWidth,
    input.availableLength,
    input.printableWidth,
    input.itemWidth,
    input.itemHeight,
    itemW,
    itemH,
    printableWidth,
  ].every((value) => Number.isFinite(value) && value > 0);
  if (!nonNegativeSettings || !validGeometry) {
    warnings.push('Completa las medidas con valores mayores que cero para generar el montaje.');
    return emptyRollResult(input, warnings);
  }
  const plan = chooseRowPlan(input, itemW, itemH, Math.max(0, input.quantity));
  const panelizationRequired = !plan;
  if (panelizationRequired)
    warnings.push(
      `Esta pieza requiere panelización: no cabe en el ancho imprimible de ${printableWidth} mm con ninguna orientación.`,
    );
  const rows = plan?.rows ?? [];
  const consumed = plan
    ? input.leader +
      plan.rows.reduce((total, row) => total + row.height, 0) +
      Math.max(0, plan.rows.length - 1) * input.gaps.y +
      input.trailer
    : input.leader + input.trailer;
  const recommendedLength = consumed * (1 + input.wastePercent / 100);
  if (recommendedLength > input.availableLength)
    warnings.push(
      `El rollo es insuficiente: se requieren ${Math.ceil(recommendedLength / 1000)} m y hay ${Math.floor(input.availableLength / 1000)} m disponibles.`,
    );
  const rowPattern = rows.map((row) => ({
    normal: row.normal,
    rotated: row.rotated,
  }));
  const layout: RollLayoutPiece[] = [];
  let nextId = 1;
  let y = input.leader;
  for (const row of rows) {
    const effectiveWidth = printableWidth;
    let x = input.marginLeft + Math.max(0, (effectiveWidth - row.width) / 2);
    for (let normal = 0; normal < row.normal; normal += 1) {
      layout.push({
        id: nextId,
        x,
        y,
        width: itemW,
        height: itemH,
        rotation: 0,
      });
      nextId += 1;
      x += itemW + input.gaps.x;
    }
    for (let rotated = 0; rotated < row.rotated; rotated += 1) {
      layout.push({
        id: nextId,
        x,
        y,
        width: itemH,
        height: itemW,
        rotation: 90,
      });
      nextId += 1;
      x += itemH + input.gaps.x;
    }
    y += row.height + input.gaps.y;
  }
  const materialArea = areaM2(input.rollWidth, consumed);
  const purchasedArea = areaM2(input.rollWidth, recommendedLength);
  const printedArea = areaM2(itemW, itemH) * input.quantity;
  const wasteArea = Math.max(0, purchasedArea - printedArea);
  const cost =
    input.costPerLinearMeter != null
      ? (input.costPerLinearMeter * recommendedLength) / 1000
      : input.costPerSquareMeter != null
        ? purchasedArea * input.costPerSquareMeter
        : undefined;
  const allNormal = rows.length > 0 && rows.every((row) => row.rotated === 0);
  const allRotated = rows.length > 0 && rows.every((row) => row.normal === 0);
  const piecesPerRow =
    rows.length > 0 ? Math.max(...rows.map((row) => row.pieces)) : 0;
  return {
    piecesPerRow,
    rows: rows.length,
    rotation: allRotated ? 90 : 0,
    linearMeters: consumed / 1000,
    recommendedLinearMeters: recommendedLength / 1000,
    materialArea,
    purchasedArea,
    printedArea,
    wasteArea,
    utilizationPercent: purchasedArea ? (printedArea / purchasedArea) * 100 : 0,
    wastePercent: purchasedArea ? (wasteArea / purchasedArea) * 100 : 0,
    remainingLength:
      Math.max(0, input.availableLength - recommendedLength) / 1000,
    materialCost: cost,
    costPerPiece: cost == null ? undefined : cost / Math.max(1, input.quantity),
    layout,
    warnings,
    panelizationRequired,
    mixedOrientation: !allNormal && !allRotated,
    rowPattern,
  };
}
