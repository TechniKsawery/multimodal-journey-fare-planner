// Real Flexpreis (2nd class, no BahnCard) read on bahn.de on 2026-12-04, departures 2026-12-16.
// The 200-300 km band must stay inside the range of those real prices (it used to be 97 EUR, too high).
import { describe, expect, it } from "vitest";
import table from "../../data/fares/db_flexpreis.json";
import { flexpreisUpperBound } from "../src/fares/db";

const REAL: Array<[string, number, number]> = [
  ["Frankfurt-Stuttgart", 205, 75.5],
  ["Hamburg-Münster", 260, 72.0],
  ["Berlin-Hannover", 255, 83.4],
  ["Berlin-Hamburg", 285, 93.4],
];

describe("DB Flexpreis band 200-300 km vs real bahn.de prices", () => {
  it("is not inflated and stays within 12 EUR of every real sample", () => {
    const band = flexpreisUpperBound(250);
    expect(band).toBe(82);
    for (const [, km, price] of REAL) {
      expect(Math.abs(flexpreisUpperBound(km) - price)).toBeLessThanOrEqual(12);
    }
    const prices = REAL.map((r) => r[2]);
    expect(band).toBeGreaterThanOrEqual(Math.min(...prices));
    expect(band).toBeLessThanOrEqual(Math.max(...prices));
  });

  it("keeps the real samples in the data file with a source", () => {
    const real = (table.probki as Array<Record<string, unknown>>).filter((p) => "cena_flexpreis_eur" in p);
    expect(real.length).toBeGreaterThanOrEqual(4);
    for (const p of real) expect(String(p["zrodlo"])).toContain("bahn.de");
  });
});
