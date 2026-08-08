import { describe, expect, it } from 'vitest';
import { calculateUtilization, calculateWaste } from './calculations';
import { allowedOrientations } from './grain';
import { validateMachineCompatibility } from './comparison';

describe('cálculos auxiliares', () => {
  it('calcula aprovechamiento y desperdicio', () => {
    expect(calculateUtilization(444600, 510400)).toBeCloseTo(87.107);
    expect(calculateWaste(510400, 444600)).toBe(65800);
  });
  it('respeta fibra cuando se solicita', () => {
    const input = { sheetWidth: 700, sheetHeight: 1000, orientation: 'grain' as const, respectGrain: true, grainDirection: 'parallelLong' as const, productGrain: 'parallelHeight' as const } as Parameters<typeof allowedOrientations>[0];
    expect(allowedOrientations(input)).toEqual({ zero: true, ninety: false });
  });
  it('devuelve una advertencia de máquina', () => {
    expect(validateMachineCompatibility(720, 1020, { id: 'm', name: 'Digital', type: 'Digital', maxWidth: 700, maxHeight: 1000, printableWidth: 680, printableHeight: 980, gripper: 0, sideMargin: 0 }).compatible).toBe(false);
  });
});
