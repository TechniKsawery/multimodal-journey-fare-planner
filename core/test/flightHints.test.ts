import { describe, expect, it } from "vitest";
import file from "../../data/flights/flight_routes.json";
import {
  AIRPORT_AFTER_MIN,
  AIRPORT_BEFORE_MIN,
  FLIGHT_ROUTES,
  egressSearchTime,
  estimateFlightTrip,
  selectFlightHints,
} from "../src/routing/flightHints";

const LUBLIN = [51.2314, 22.5692] as const;
const GELSENKIRCHEN = [51.5049, 7.1022] as const;
const KRAKOW = [50.0647, 19.945] as const;
const BERLIN = [52.5251, 13.3694] as const;

describe("flight route data", () => {
  it("every route has a source, a verification date, carriers and a plausible flight time, and no price", () => {
    expect(FLIGHT_ROUTES.length).toBeGreaterThan(0);
    for (const r of FLIGHT_ROUTES) {
      expect(r.source, r.id).toMatch(/^https:\/\//);
      expect(r.verified, r.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(r.carriers.length, r.id).toBeGreaterThan(0);
      for (const c of r.carriers) expect(c.url, `${r.id} ${c.iata}`).toMatch(/^https:\/\//);
      expect(r.flightMin, r.id).toBeGreaterThan(30);
      expect(r.flightMin, r.id).toBeLessThan(300);
    }
    expect(JSON.stringify(file.trasy)).not.toMatch(/"(cena|price|waluta|currency)/i);
  });
  it("does not offer routes without a direct flight (rejected list)", () => {
    const ids = new Set(FLIGHT_ROUTES.map((r) => r.id));
    for (const bad of file.odrzucone) expect(ids.has(bad.id), bad.id).toBe(false);
  });
});

describe("selectFlightHints", () => {
  it("Lublin -> Gelsenkirchen offers Warsaw flights (Dusseldorf and Dortmund)", () => {
    const ids = selectFlightHints(LUBLIN, GELSENKIRCHEN).map((h) => h.route.id).sort();
    expect(ids).toEqual(["waw-dtm", "waw-dus"]);
  });
  it("works in the opposite direction, with the airport end swapped", () => {
    const h = selectFlightHints(GELSENKIRCHEN, LUBLIN).find((x) => x.route.id === "waw-dtm");
    expect(h?.from.iata).toBe("DTM");
    expect(h?.to.iata).toBe("WAW");
  });
  it("offers nothing for a short trip or for places far from the airports", () => {
    expect(selectFlightHints([52.2297, 21.0122], [51.7592, 19.456])).toEqual([]);
    expect(selectFlightHints(KRAKOW, GELSENKIRCHEN).length).toBeLessThanOrEqual(2);
    // Kraków is ~250 km from Warsaw but the rail share of Kraków -> Berlin through WAW/DUS is a detour: nothing
    expect(selectFlightHints(KRAKOW, BERLIN)).toEqual([]);
  });
  it("respects max", () => {
    expect(selectFlightHints(LUBLIN, GELSENKIRCHEN, { max: 1 })).toHaveLength(1);
  });
});

describe("estimate helpers", () => {
  it("searches the rail part after the airport time, the typical flight and the landing buffer", () => {
    const at = egressSearchTime("2026-12-20T08:00:00Z", 105);
    expect(Date.parse(at) - Date.parse("2026-12-20T08:00:00Z")).toBe((AIRPORT_BEFORE_MIN + 105 + AIRPORT_AFTER_MIN) * 60_000);
  });
  it("door to door time runs from the first departure to the last arrival", () => {
    const e = estimateFlightTrip(
      { startTime: "2026-12-20T05:00:00Z", endTime: "2026-12-20T07:00:00Z" },
      { startTime: "2026-12-20T13:00:00Z", endTime: "2026-12-20T13:30:00Z" },
      105,
    );
    expect(e).toEqual({ totalMin: 510, accessMin: 120, egressMin: 30, flightMin: 105 });
  });
});
