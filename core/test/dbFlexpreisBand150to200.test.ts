// Band 150-200 km must stay close to real Flexpreis data:
// vzbv Preismonitoring (Fahrplanjahr 2025) Frankfurt-Köln ~190 km: median 79.20, range 42.30-114.20;
// bahn.de sample 2026-12-04 Köln-Frankfurt: 86.80.
import { describe, expect, it } from "vitest";
import { flexpreisUpperBound } from "../src/fares/db";

describe("DB Flexpreis band 150-200 km vs real data", () => {
  it("stays within 10 EUR of the vzbv median and inside the yearly range", () => {
    const band = flexpreisUpperBound(190);
    expect(Math.abs(band - 79.2)).toBeLessThanOrEqual(10);
    expect(band).toBeGreaterThanOrEqual(42.3);
    expect(band).toBeLessThanOrEqual(114.2);
    expect(Math.abs(band - 86.8)).toBeLessThanOrEqual(12);
  });
});
