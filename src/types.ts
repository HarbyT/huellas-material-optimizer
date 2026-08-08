export type GrainDirection = 'unknown' | 'parallelLong' | 'parallelShort' | 'parallelWidth' | 'parallelHeight';
export type ProductGrain = 'indifferent' | 'parallelWidth' | 'parallelHeight' | 'parallelSpine';
export type SheetOrientation = 'auto' | 'no-rotate' | 'allow-rotation' | 'grain';
export type Unit = 'mm' | 'cm';
export type MachineType = 'Offset' | 'Digital' | 'Guillotina' | 'Plotter' | 'Gran formato';

export interface Bleed { top: number; bottom: number; left: number; right: number }
export interface Gaps { x: number; y: number }
export interface Margins { left: number; right: number; top: number; bottom: number; gripper: number }

export interface MaterialPreset {
  id: string; name: string; category: string; width: number; height: number;
  grammage: number; grainDirection: GrainDirection; cost?: number; supplier?: string;
}

export interface MachinePreset {
  id: string; name: string; type: MachineType; maxWidth: number; maxHeight: number;
  printableWidth: number; printableHeight: number; gripper: number; sideMargin: number;
}

export interface SheetInput {
  materialName: string; sheetWidth: number; sheetHeight: number; grammage: number;
  pricePerSheet?: number; finishedWidth: number; finishedHeight: number; quantity: number;
  bleed: Bleed; gaps: Gaps; margins: Margins; orientation: SheetOrientation;
  grainDirection: GrainDirection; productGrain: ProductGrain; respectGrain: boolean;
  wastePercent: number; wasteSheets: number; machine?: MachinePreset;
}

export interface LayoutPiece { id: number; x: number; y: number; width: number; height: number; rotation: 0 | 90 }
export interface LayoutCandidate {
  orientation0Count: number; orientation90Count: number; piecesPerSheet: number;
  usedArea: number; complexity: number; strategy: string; layout: LayoutPiece[];
}
export interface SheetOptimizationResult {
  piecesPerSheet: number; orientation0Count: number; orientation90Count: number;
  sheetsRequired: number; recommendedSheets: number; productionCapacity: number;
  overrun: number; utilizationPercent: number; wastePercent: number;
  sheetArea: number; usableArea: number; usedArea: number; wasteArea: number;
  weightPerSheetKg: number; totalWeightKg: number; finishedWeightKg: number;
  materialCost?: number; wasteCost?: number; costPerFinishedUnit?: number;
  layout: LayoutPiece[]; strategy: string; warnings: string[]; machineCompatible?: boolean;
  alternatives: Array<{
    piecesPerSheet: number;
    orientation0Count: number;
    orientation90Count: number;
    usedArea: number;
    utilizationPercent: number;
    wastePercent: number;
    strategy: string;
    layout: LayoutPiece[];
  }>;
}

export interface RollInput {
  materialName: string; rollWidth: number; availableLength: number; costPerLinearMeter?: number;
  costPerSquareMeter?: number; printableWidth: number; marginLeft: number; marginRight: number;
  leader: number; trailer: number; itemWidth: number; itemHeight: number; quantity: number;
  bleed: Bleed; gaps: Gaps; allowRotation: boolean; wastePercent: number;
}
export interface RollLayoutPiece { id: number; x: number; y: number; width: number; height: number; rotation: 0 | 90 }
export interface RollOptimizationResult {
  piecesPerRow: number; rows: number; rotation: 0 | 90; linearMeters: number;
  recommendedLinearMeters: number; materialArea: number; purchasedArea: number;
  printedArea: number; wasteArea: number; utilizationPercent: number; wastePercent: number;
  remainingLength: number; materialCost?: number; costPerPiece?: number;
  layout: RollLayoutPiece[]; warnings: string[]; panelizationRequired: boolean;
  mixedOrientation: boolean; rowPattern: Array<{ normal: number; rotated: number }>;
}

export interface CalculationHistory {
  id: string; name: string; date: string; type: 'sheet' | 'roll'; material: string;
  size: string; quantity: number; headline: string; input: SheetInput | RollInput;
}
