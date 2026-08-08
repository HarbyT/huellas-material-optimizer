import type { GrainDirection, ProductGrain, SheetInput } from '../types';

type Axis = 'width' | 'height' | null;

function grainAxis(direction: GrainDirection, width: number, height: number): Axis {
  if (direction === 'parallelWidth') return 'width';
  if (direction === 'parallelHeight') return 'height';
  if (direction === 'parallelLong') return width >= height ? 'width' : 'height';
  if (direction === 'parallelShort') return width < height ? 'width' : 'height';
  return null;
}

function requiredAxis(productGrain: ProductGrain): Axis {
  if (productGrain === 'parallelWidth') return 'width';
  if (productGrain === 'parallelHeight' || productGrain === 'parallelSpine') return 'height';
  return null;
}

export function allowedOrientations(input: SheetInput): { zero: boolean; ninety: boolean; warning?: string } {
  if (!input.respectGrain || input.productGrain === 'indifferent' || input.grainDirection === 'unknown') {
    return { zero: input.orientation !== 'no-rotate' || true, ninety: input.orientation !== 'no-rotate' };
  }
  const sheetAxis = grainAxis(input.grainDirection, input.sheetWidth, input.sheetHeight);
  const productAxis = requiredAxis(input.productGrain);
  if (!sheetAxis || !productAxis) return { zero: true, ninety: true };
  const zero = sheetAxis === productAxis;
  const ninety = !zero;
  if (input.orientation === 'no-rotate') return { zero, ninety: false, warning: zero ? undefined : 'La orientación sin rotar no cumple el sentido de fibra requerido.' };
  return { zero, ninety, warning: zero || ninety ? undefined : 'La fibra del material y del producto son incompatibles.' };
}

export function grainLabel(direction: GrainDirection) {
  return ({ unknown: 'Desconocida', parallelLong: 'Paralela al lado largo', parallelShort: 'Paralela al lado corto', parallelWidth: 'Paralela al ancho', parallelHeight: 'Paralela al alto' } as Record<GrainDirection, string>)[direction];
}
