// "Compare through another node": pure helpers (no network). The requests themselves live in service.ts.
import { MIN_TRANSFER_MINUTES_WALK } from "../../../core/src/routing/transfers";
import { localDate } from "../../../core/src/routing/variants";
import type { Itinerary } from "../types";

/** The part of a raw Transitous itinerary the helpers read and keep. */
export interface RawLeg { mode: string; from: { name: string }; to: { name: string }; startTime: string; endTime: string }
export interface RawItin { startTime: string; endTime: string; legs: RawLeg[]; viaHub?: string }

const t = (iso: string): number => Date.parse(iso);

/** Earliest-arriving itinerary of the first leg that departs on the requested day (Warsaw time), or null. */
export function pickFirstLeg(list: RawItin[], requestDate: string): RawItin | null {
  const ok = list.filter((i) => i.legs.some((l) => l.mode !== "WALK") && localDate(new Date(i.startTime)) === requestDate);
  ok.sort((a, b) => t(a.endTime) - t(b.endTime));
  return ok[0] ?? null;
}

/** Earliest-arriving itinerary of the second leg (the query already starts after the buffer), or null. */
export function pickSecondLeg(list: RawItin[], notBefore: number): RawItin | null {
  const ok = list.filter((i) => i.legs.some((l) => l.mode !== "WALK") && t(i.startTime) >= notBefore);
  ok.sort((a, b) => t(a.endTime) - t(b.endTime));
  return ok[0] ?? null;
}

/** The time the second leg is searched from: arrival of the first leg plus the rail<->rail change buffer of core/. */
export const secondLegTime = (first: RawItin): string => new Date(t(first.endTime) + MIN_TRANSFER_MINUTES_WALK * 60_000).toISOString();

export function combineViaHub(first: RawItin, second: RawItin, hubName: string): RawItin {
  return { startTime: first.startTime, endTime: second.endTime, legs: [...first.legs, ...second.legs], viaHub: hubName };
}

/** Names of the transit legs' ends in order: two itineraries with the same signature are the same journey. */
export function signature(i: RawItin): string {
  return JSON.stringify(i.legs.filter((l) => l.mode !== "WALK").map((l) => [l.from.name, l.to.name]));
}

/** A route that visits the same station twice (goes there and back) is a detour, not a variant. */
export function revisits(i: RawItin): boolean {
  const seen = new Set<string>();
  const transit = i.legs.filter((l) => l.mode !== "WALK");
  for (let k = 0; k < transit.length; k++) {
    if (k === 0) seen.add(transit[0].from.name);
    const to = transit[k].to.name;
    if (seen.has(to) && k < transit.length - 1) return true;
    seen.add(to);
  }
  return false;
}

/** Drops combined itineraries that repeat a direct one (or each other) or double back. */
export function dedupeVia(direct: RawItin[], via: RawItin[]): RawItin[] {
  const seen = new Set(direct.map(signature));
  const out: RawItin[] = [];
  for (const v of via) {
    const s = signature(v);
    if (seen.has(s) || revisits(v)) continue;
    seen.add(s);
    out.push(v);
  }
  return out;
}

export interface HubComparisonRow {
  hub: string;
  /** Cheapest fully priced variant through this hub (PLN), undefined = no fully priced one. */
  pricePln?: number;
  /** Difference to the cheapest fully priced direct variant; undefined when either side has no full price. */
  priceDeltaPln?: number;
  durationMin: number;
  /** Difference of the fastest variants (minutes); positive = longer than direct. */
  durationDeltaMin?: number;
}

const fullPrice = (i: Itinerary): boolean => !i.partial && !i.noPrice && !i.otherDay;

/**
 * Per hub: its cheapest fully priced variant and fastest time, against the direct variants of the same search.
 * Variants without a full price are never compared on price (we do not guess).
 */
export function compareHubs(all: Itinerary[], hubOf: (i: Itinerary) => string | undefined): HubComparisonRow[] {
  const direct = all.filter((i) => !hubOf(i) && !i.otherDay);
  const directPrice = Math.min(...direct.filter(fullPrice).map((i) => i.totalPln));
  const directTime = Math.min(...direct.map((i) => i.durationMin));
  const hubs = [...new Set(all.map(hubOf).filter((h): h is string => !!h))];
  return hubs.map((hub) => {
    const mine = all.filter((i) => hubOf(i) === hub);
    const priced = mine.filter(fullPrice);
    const pricePln = priced.length ? Math.min(...priced.map((i) => i.totalPln)) : undefined;
    const durationMin = Math.min(...mine.map((i) => i.durationMin));
    return {
      hub,
      pricePln,
      priceDeltaPln: pricePln !== undefined && Number.isFinite(directPrice) ? pricePln - directPrice : undefined,
      durationMin,
      durationDeltaMin: Number.isFinite(directTime) ? durationMin - directTime : undefined,
    };
  });
}
