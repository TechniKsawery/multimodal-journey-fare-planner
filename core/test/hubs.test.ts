import { describe, expect, it } from "vitest";
import { HUB_MAX_COUNT, TRANSFER_HUBS, selectHubs } from "../src/routing/hubs";

const LUBLIN = [51.2314, 22.5692] as const;
const GELSENKIRCHEN = [51.5049, 7.1022] as const;
const WARSZAWA = [52.2297, 21.0122] as const;
const BERLIN = [52.52, 13.405] as const;

describe("selectHubs", () => {
  it("offers Berlin and Frankfurt (Oder) among the nodes for PL -> DE, at most HUB_MAX_COUNT", () => {
    const all = selectHubs(LUBLIN, GELSENKIRCHEN, { max: 99 }).map((c) => c.hub.id);
    expect(all).toContain("berlin");
    expect(all).toContain("ffo");
    expect(selectHubs(LUBLIN, GELSENKIRCHEN).length).toBeLessThanOrEqual(HUB_MAX_COUNT);
  });
  it("sorts by the smallest detour and keeps every ratio within the limit", () => {
    const r = selectHubs(LUBLIN, GELSENKIRCHEN, { max: 99 });
    for (let i = 1; i < r.length; i++) expect(r[i].detourRatio).toBeGreaterThanOrEqual(r[i - 1].detourRatio);
    for (const c of r) {
      expect(c.detourRatio).toBeGreaterThanOrEqual(1);
      expect(c.detourRatio).toBeLessThanOrEqual(1.25);
    }
  });
  it("never offers a hub that is the origin or destination city", () => {
    const ids = selectHubs(WARSZAWA, GELSENKIRCHEN, { max: 99 }).map((c) => c.hub.id);
    expect(ids).not.toContain("warszawa");
  });
  it("skips hubs excluded by name", () => {
    const ids = selectHubs(LUBLIN, GELSENKIRCHEN, { max: 99, exclude: ["berlin hbf"] }).map((c) => c.hub.id);
    expect(ids).not.toContain("berlin");
  });
  it("makes no suggestion for a short trip", () => {
    expect(selectHubs(WARSZAWA, [52.4064, 16.9252])).toEqual([]); // Warszawa -> Poznań is ~280 km, but Berlin is a detour
    expect(selectHubs(WARSZAWA, [52.4, 21.2])).toEqual([]);
  });
  it("does not offer hubs that are a big detour (Hannover for Lublin -> Kraków)", () => {
    expect(selectHubs(LUBLIN, [50.0647, 19.945], { max: 99 }).map((c) => c.hub.id)).not.toContain("hannover");
  });
  it("hub coordinates look like the corridor (sanity)", () => {
    for (const h of TRANSFER_HUBS) {
      expect(h.ref.lat).toBeGreaterThan(49);
      expect(h.ref.lat).toBeLessThan(55);
      expect(h.ref.lon).toBeGreaterThan(5);
      expect(h.ref.lon).toBeLessThan(25);
    }
    expect(selectHubs(BERLIN, LUBLIN, { max: 99 }).length).toBeGreaterThan(0);
  });
});
