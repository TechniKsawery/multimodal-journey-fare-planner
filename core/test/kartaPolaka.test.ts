// Karta Polaka: 37% relief on PKP single rail tickets (art. 6 ust. 1 pkt 6 ustawy o Karcie Polaka,
// Dz.U. 2026 poz. 76). The profile code "karta_polaka" must apply exactly the statutory 37%.
import { describe, expect, it } from "vitest";
import table from "../../data/fares/pkp_intercity.json";
import { estimatePrice } from "../src/fares/calculator";
import { Carrier, defaultProfile, makeSegment } from "../src/fares/model";

const seg = (code: string) =>
  makeSegment({ carrier: Carrier.PKP_INTERCITY, origin: "A", destination: "B", distance_km: 100, discounts: { ...defaultProfile(), pkp_ulga_kod: code } });

describe("Karta Polaka relief (PKP)", () => {
  it("is in the verified table as 37%", () => {
    expect(table.ulgi_procent.karta_polaka).toBe(37);
  });
  it("reduces the base fare by 37%", () => {
    const base = estimatePrice(seg("brak"));
    const kp = estimatePrice(seg("karta_polaka"));
    expect(kp.amount).toBe(Math.round(base.amount * 0.63 * 100) / 100);
    expect(kp.breakdown["ulga_procent"]).toBe(37);
    expect(kp.breakdown["zrodlo_ulgi_url"]).toBeTruthy();
  });
});
