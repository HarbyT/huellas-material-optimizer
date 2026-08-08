import { describe, expect, it } from 'vitest';
import { optimizeSheet } from './sheetOptimizer';
import type { SheetInput } from '../types';

const base: SheetInput = { materialName: 'Prueba', sheetWidth: 580, sheetHeight: 880, grammage: 150, finishedWidth: 260, finishedHeight: 190, quantity: 99, bleed: { top: 0, bottom: 0, left: 0, right: 0 }, gaps: { x: 0, y: 0 }, margins: { left: 0, right: 0, top: 0, bottom: 0, gripper: 0 }, orientation: 'allow-rotation', grainDirection: 'unknown', productGrain: 'indifferent', respectGrain: false, wastePercent: 0, wasteSheets: 0 };

describe('optimizeSheet', () => {
  it('preserva el caso de regresión 58 × 88 / 26 × 19', () => {
    const result = optimizeSheet(base);
    expect(result.piecesPerSheet).toBe(9);
    expect(result.sheetsRequired).toBe(11);
    expect(result.productionCapacity).toBe(99);
    expect(result.utilizationPercent).toBeCloseTo(87.107, 2);
    expect(result.totalWeightKg).toBeCloseTo(0.84216, 4);
  });
  it('detecta una pieza 1 mm mayor', () => {
    const result = optimizeSheet({ ...base, finishedWidth: 581, finishedHeight: 881 });
    expect(result.piecesPerSheet).toBe(0);
    expect(result.warnings.length).toBeGreaterThan(0);
  });
  it('aplica separación y márgenes', () => {
    const result = optimizeSheet({ ...base, quantity: 1, finishedWidth: 190, finishedHeight: 260, gaps: { x: 3, y: 3 }, margins: { left: 10, right: 10, top: 10, bottom: 10, gripper: 5 } });
    expect(result.piecesPerSheet).toBeGreaterThan(0);
  });
  it('encuentra 10 piezas en un pliego de 100 x 70 cm usando bandas mixtas', () => {
    const result = optimizeSheet({
      ...base,
      sheetWidth: 1000,
      sheetHeight: 700,
      finishedWidth: 220,
      finishedHeight: 280,
      quantity: 10,
      orientation: 'allow-rotation',
    });
    expect(result.piecesPerSheet).toBe(10);
    expect(result.orientation0Count).toBe(4);
    expect(result.orientation90Count).toBe(6);
    expect(result.alternatives.length).toBeGreaterThan(1);
  });
  it('devuelve una advertencia segura cuando una medida queda en cero', () => {
    const result = optimizeSheet({ ...base, finishedWidth: 0, finishedHeight: 0 });
    expect(result.piecesPerSheet).toBe(0);
    expect(result.warnings.some((warning) => warning.includes('mayores que cero'))).toBe(true);
  });
});
