import type { SheetInput } from '../types';

export const mmToM = (value: number) => value / 1000;
export const areaM2 = (width: number, height: number) => mmToM(width) * mmToM(height);
export const safeFloor = (value: number) => Math.max(0, Math.floor(value + 1e-9));
export const safeCeil = (value: number) => Math.max(0, Math.ceil(value - 1e-9));

export function calculateSheetWeight(input: SheetInput, sheets: number) {
  return areaM2(input.sheetWidth, input.sheetHeight) * input.grammage * sheets / 1000;
}

export function calculateFinishedWeight(input: SheetInput, units: number) {
  return areaM2(input.finishedWidth, input.finishedHeight) * input.grammage * units / 1000;
}

export const calculatePaperWeight = calculateSheetWeight;
export const calculateUtilization = (usedArea: number, totalArea: number) => totalArea > 0 ? usedArea / totalArea * 100 : 0;
export const calculateSheetRequirements = (quantity: number, piecesPerSheet: number) => piecesPerSheet > 0 ? Math.ceil(quantity / piecesPerSheet) : 0;
export const calculateWaste = (totalArea: number, usedArea: number) => Math.max(0, totalArea - usedArea);

export function calculateCost(pricePerSheet: number | undefined, sheets: number, wasteSheets: number) {
  if (pricePerSheet == null || !Number.isFinite(pricePerSheet)) return undefined;
  return { total: pricePerSheet * sheets, waste: pricePerSheet * wasteSheets };
}

export function validateFinitePositive(values: Record<string, number>, integerKeys: string[] = []) {
  const errors: string[] = [];
  for (const [key, value] of Object.entries(values)) {
    if (!Number.isFinite(value)) errors.push(`${key} debe ser un número válido.`);
    else if (value < 0 || (integerKeys.includes(key) && !Number.isInteger(value))) errors.push(`${key} no puede ser negativo ni fraccionario.`);
  }
  return errors;
}
