import type { CalculationHistory, MaterialPreset, MachinePreset } from '../types';

const keys = { materials: 'huellas-materials', machines: 'huellas-machines', history: 'huellas-history' };
const read = <T>(key: string, fallback: T): T => { try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback; } catch { return fallback; } };
const write = <T>(key: string, value: T) => localStorage.setItem(key, JSON.stringify(value));
export const getMaterials = () => read<MaterialPreset[]>(keys.materials, []);
export const saveMaterials = (value: MaterialPreset[]) => write(keys.materials, value);
export const getMachines = () => read<MachinePreset[]>(keys.machines, []);
export const saveMachines = (value: MachinePreset[]) => write(keys.machines, value);
export const getHistory = () => read<CalculationHistory[]>(keys.history, []);
export const saveHistory = (value: CalculationHistory[]) => write(keys.history, value.slice(0, 12));
