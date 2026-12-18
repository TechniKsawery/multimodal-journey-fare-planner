import { describe, expect, it } from "vitest";
import { combineViaHub, compareHubs, dedupeVia, pickFirstLeg, pickSecondLeg, revisits, secondLegTime, signature, type RawItin } from "./hubs";
import type { Itinerary } from "../types";

const leg = (from: string, to: string, s: string, e: string, mode = "REGIONAL_RAIL") => ({ mode, from: { name: from }, to: { name: to }, startTime: s, endTime: e });
const itin = (legs: ReturnType<typeof leg>[]): RawItin => ({ startTime: legs[0].startTime, endTime: legs[legs.length - 1].endTime, legs });

const A = itin([leg("Lublin Główny", "Warszawa Centralna", "2026-12-20T05:00:00+01:00", "2026-12-20T07:00:00+01:00")]);
const B = itin([leg("Warszawa Centralna", "Berlin Hbf", "2026-12-20T08:00:00+01:00", "2026-12-20T14:00:00+01:00")]);

describe("hub helpers", () => {
  it("picks the earliest-arriving first leg that departs on the requested day", () => {
    const next = itin([leg("Lublin Główny", "Warszawa Centralna", "2026-12-21T05:00:00+01:00", "2026-12-21T06:00:00+01:00")]);
    expect(pickFirstLeg([next, A], "2026-12-20")).toBe(A);
    expect(pickFirstLeg([next], "2026-12-20")).toBeNull();
  });
  it("second leg must not start before the first arrives", () => {
    expect(pickSecondLeg([B], Date.parse(A.endTime))).toBe(B);
    expect(pickSecondLeg([B], Date.parse(B.startTime) + 1)).toBeNull();
  });
  it("searches the second leg 30 minutes after arrival (core transfer buffer)", () => {
    expect(Date.parse(secondLegTime(A)) - Date.parse(A.endTime)).toBe(30 * 60_000);
  });
  it("combines the legs and remembers the hub", () => {
    const c = combineViaHub(A, B, "Warszawa Centralna");
    expect(c.legs).toHaveLength(2);
    expect(c.startTime).toBe(A.startTime);
    expect(c.endTime).toBe(B.endTime);
    expect(c.viaHub).toBe("Warszawa Centralna");
  });
  it("drops variants that repeat a direct one or double back, keeps the others", () => {
    const via = combineViaHub(A, B, "Warszawa Centralna");
    expect(dedupeVia([via], [via])).toEqual([]);
    expect(signature(via)).toBe(signature(combineViaHub(A, B, "x")));
    const there = itin([leg("Lublin Główny", "Berlin Hbf", "2026-12-20T05:00:00+01:00", "2026-12-20T13:00:00+01:00"), leg("Berlin Hbf", "Szczecin Główny", "2026-12-20T14:00:00+01:00", "2026-12-20T16:00:00+01:00"), leg("Szczecin Główny", "Berlin Hbf", "2026-12-20T17:00:00+01:00", "2026-12-20T19:00:00+01:00"), leg("Berlin Hbf", "Köln Hbf", "2026-12-20T20:00:00+01:00", "2026-12-20T23:00:00+01:00")]);
    expect(revisits(there)).toBe(true);
    expect(dedupeVia([], [there, via])).toEqual([via]);
  });
});

const row = (p: Partial<Itinerary>): Itinerary => ({ id: "x", legs: [], transfers: [], totalPln: 100, durationMin: 600, status: "estimate", ...p });

describe("compareHubs", () => {
  it("compares price and time with the best direct variant, only on full prices", () => {
    const all = [
      row({ totalPln: 300, durationMin: 600 }),
      row({ totalPln: 250, durationMin: 700 }),
      row({ viaHub: "Berlin Hbf", totalPln: 200, durationMin: 660 }),
      row({ viaHub: "Berlin Hbf", totalPln: 280, durationMin: 640 }),
      row({ viaHub: "Poznań Główny", totalPln: 90, durationMin: 500, partial: true }),
    ];
    const rows = compareHubs(all, (i) => i.viaHub);
    const berlin = rows.find((r) => r.hub === "Berlin Hbf")!;
    expect(berlin.pricePln).toBe(200);
    expect(berlin.priceDeltaPln).toBe(-50);
    expect(berlin.durationMin).toBe(640);
    expect(berlin.durationDeltaMin).toBe(40);
    const poznan = rows.find((r) => r.hub === "Poznań Główny")!;
    expect(poznan.pricePln).toBeUndefined(); // partial price: never compared
    expect(poznan.priceDeltaPln).toBeUndefined();
  });
  it("has no price delta when no direct variant has a full price", () => {
    const rows = compareHubs([row({ noPrice: true }), row({ viaHub: "Berlin Hbf", totalPln: 100 })], (i) => i.viaHub);
    expect(rows[0].priceDeltaPln).toBeUndefined();
  });
  it("returns nothing without hubs", () => {
    expect(compareHubs([row({})], (i) => i.viaHub)).toEqual([]);
  });
});
