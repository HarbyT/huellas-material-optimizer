import type { MachinePreset, SheetInput, SheetOptimizationResult } from '../types';
import { optimizeSheet } from './sheetOptimizer';

export function validateMachineCompatibility(sheetWidth: number, sheetHeight: number, machine?: MachinePreset) {
  if (!machine) return { compatible: true, message: undefined };
  const compatible = sheetWidth <= machine.maxWidth && sheetHeight <= machine.maxHeight;
  return { compatible, message: compatible ? undefined : `Este montaje de ${sheetWidth} × ${sheetHeight} mm no cabe en la máquina seleccionada.` };
}

export function compareSheetFormats(input: SheetInput, formats: Array<{ width: number; height: number }>): Array<{ format: { width: number; height: number }; result: SheetOptimizationResult }> {
  return formats.map((format) => ({ format, result: optimizeSheet({ ...input, sheetWidth: format.width, sheetHeight: format.height }) }));
}
