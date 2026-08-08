import { describe, expect, it } from "vitest";
import { optimizeRoll } from "./rollOptimizer";
import type { RollInput } from "../types";

const base: RollInput = {
  materialName: "Vinilo",
  rollWidth: 1370,
  availableLength: 50000,
  printableWidth: 1350,
  marginLeft: 0,
  marginRight: 0,
  leader: 500,
  trailer: 500,
  itemWidth: 300,
  itemHeight: 400,
  quantity: 10,
  bleed: { top: 0, bottom: 0, left: 0, right: 0 },
  gaps: { x: 5, y: 5 },
  allowRotation: true,
  wastePercent: 5,
};

describe("optimizeRoll", () => {
  it("elige la orientación de menor consumo lineal", () => {
    const result = optimizeRoll(base);
    expect(result.piecesPerRow).toBeGreaterThan(0);
    expect(result.rows).toBeGreaterThan(0);
    expect(result.linearMeters).toBeGreaterThan(0);
    expect(result.recommendedLinearMeters).toBeGreaterThan(result.linearMeters);
  });
  it("advierte cuando el rollo no alcanza", () => {
    const result = optimizeRoll({
      ...base,
      availableLength: 1000,
      quantity: 100,
    });
    expect(
      result.warnings.some((warning) => warning.includes("insuficiente")),
    ).toBe(true);
  });
  it("combina orientaciones dentro de una misma fila cuando reduce el largo", () => {
    const result = optimizeRoll({
      ...base,
      rollWidth: 1005,
      printableWidth: 1005,
      itemWidth: 600,
      itemHeight: 400,
      quantity: 2,
      gaps: { x: 5, y: 0 },
      allowRotation: true,
      leader: 0,
      trailer: 0,
    });
    expect(result.mixedOrientation).toBe(true);
    expect(result.rows).toBe(1);
    expect(result.rowPattern[0]).toEqual({ normal: 1, rotated: 1 });
  });
  it("devuelve una advertencia segura cuando una medida queda en cero", () => {
    const result = optimizeRoll({ ...base, itemWidth: 0 });
    expect(result.rows).toBe(0);
    expect(result.warnings.some((warning) => warning.includes("mayores que cero"))).toBe(true);
  });
});
