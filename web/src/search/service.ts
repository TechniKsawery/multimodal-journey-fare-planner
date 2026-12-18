// Network side of the search: the Transitous client from core/ (cache, retries, per-search budget,
// https only) plus a per-day cap kept in localStorage so one browser cannot hammer the shared
// service (policy: stay far below 720 /plan a day). Only requests that really hit the network are
// counted, cached answers are free.
import { allItineraries } from "../../../core/src/routing/motis";
import {
  FAST_QUERY_ITINERARIES,
  QueryBudget as SearchBudget,
  createTransitousClient,
  fastBudget,
  type GeocodeSuggestion,
} from "../../../core/src/routing/transitousClient";
import { fold, localQuery } from "../../../core/src/places/aliases";
import { MotisError } from "../../../core/src/routing/errors";
import { HUB_MAX_COUNT, selectHubs } from "../../../core/src/routing/hubs";
import { FLIGHT_HINT_REQUESTS, FLIGHT_MAX_HINTS, egressSearchTime, estimateFlightTrip, selectFlightHints, type FlightEstimate, type FlightHint } from "../../../core/src/routing/flightHints";
import { combineViaHub, dedupeVia, pickFirstLeg, pickSecondLeg, secondLegTime, type RawItin } from "./hubs";
import { BudgetExceededError, DEFAULT_DAILY_GEOCODE_BUDGET, DEFAULT_DAILY_PLAN_BUDGET, QueryBudget } from "../transitous";

export type { GeocodeSuggestion };

export const client = createTransitousClient();
export const planBudget = new QueryBudget(DEFAULT_DAILY_PLAN_BUDGET);
const geocodeBudget = new QueryBudget(DEFAULT_DAILY_GEOCODE_BUDGET, undefined, undefined, "geocode");

/** Runs `fn`, then charges the daily budget for the network requests it actually sent. */
async function metered<T>(budget: QueryBudget, fn: () => Promise<T>): Promise<T> {
  if (budget.remaining() <= 0) throw new BudgetExceededError();
  const before = client.stats.requests;
  try {
    return await fn();
  } finally {
    for (let i = client.stats.requests - before; i > 0; i--) budget.take();
  }
}

/**
 * Better order for the geocoder's answers: exact name first, then names that start with what was typed,
 * then the rest; the geocoder's own order is kept inside each group (stable sort).
 */
export function rankSuggestions(typed: string, list: GeocodeSuggestion[]): GeocodeSuggestion[] {
  const q = fold(localQuery(typed));
  const score = (s: GeocodeSuggestion): number => {
    const n = fold(s.name);
    return n === q ? 0 : n.startsWith(q) ? 1 : 2;
  };
  return list.map((s, i) => ({ s, i, k: score(s) })).sort((a, b) => a.k - b.k || a.i - b.i).map((x) => x.s);
}

/** Place suggestions. City names in any language ("Cologne", "Krakau") are turned into the local ones first. */
export const suggest = async (text: string, signal?: AbortSignal): Promise<GeocodeSuggestion[]> =>
  rankSuggestions(text, await metered(geocodeBudget, () => client.geocodeSuggestions(localQuery(text), 7, signal)));

/** Raw Transitous itineraries for one search (empty array = the service found nothing). */
export async function searchRoutes(
  from: GeocodeSuggestion,
  to: GeocodeSuggestion,
  whenIso: string,
  signal?: AbortSignal,
): Promise<unknown[]> {
  try {
    const payload = await metered(planBudget, () =>
      client.plan(`${from.lat},${from.lon}`, `${to.lat},${to.lon}`, whenIso, {
        numItineraries: FAST_QUERY_ITINERARIES,
        maxTransfers: 5,
        budget: fastBudget(),
        signal,
      }),
    );
    return allItineraries(payload).slice(0, 20);
  } catch (e) {
    if (e instanceof MotisError && e.msg.key === "err.motis_no_itinerary") return [];
    throw e;
  }
}

/** /plan requests one hub costs (origin -> hub, hub -> destination). */
export const HUB_REQUESTS = 2;

/** Hubs that make sense for this pair of places, decided offline (0 requests). */
export const hubsFor = (from: GeocodeSuggestion, to: GeocodeSuggestion) =>
  selectHubs([from.lat, from.lon], [to.lat, to.lon], { max: HUB_MAX_COUNT, exclude: [from.name, to.name] });

export interface HubSearchResult {
  /** Combined raw itineraries (each carries `viaHub`), duplicates of the direct ones removed. */
  itineraries: unknown[];
  /** Hubs that were really queried (they cost requests even when nothing was found). */
  tried: string[];
}

/**
 * The same trip through other transfer hubs: for each hub two requests (origin -> hub, then hub -> destination
 * from the arrival plus the transfer buffer), one hub after another. Only on the user's explicit request; the daily
 * budget is checked before every hub, identical queries come from the cache for free.
 */
export async function searchViaHubs(
  from: GeocodeSuggestion,
  to: GeocodeSuggestion,
  whenIso: string,
  requestDate: string,
  direct: unknown[],
  signal?: AbortSignal,
): Promise<HubSearchResult> {
  const combined: RawItin[] = [];
  const tried: string[] = [];
  for (const { hub } of hubsFor(from, to)) {
    if (planBudget.remaining() < HUB_REQUESTS) break;
    const at = `${hub.ref.lat},${hub.ref.lon}`;
    tried.push(hub.ref.name);
    try {
      const joined = await metered(planBudget, async () => {
        const budget = new SearchBudget(HUB_REQUESTS);
        const opts = { numItineraries: FAST_QUERY_ITINERARIES, maxTransfers: 5, budget, signal };
        const first = pickFirstLeg(allItineraries(await client.plan(`${from.lat},${from.lon}`, at, whenIso, opts)) as RawItin[], requestDate);
        if (!first) return null;
        const secondRaw = allItineraries(await client.plan(at, `${to.lat},${to.lon}`, secondLegTime(first), opts)) as RawItin[];
        const second = pickSecondLeg(secondRaw, Date.parse(first.endTime));
        return second ? combineViaHub(first, second, hub.ref.name) : null;
      });
      if (joined) combined.push(joined);
    } catch (e) {
      // no connection to/from this hub: just no variant through it; anything else (abort, budget, network) is reported
      if (!(e instanceof MotisError)) throw e;
    }
  }
  return { itineraries: dedupeVia(direct as RawItin[], combined), tried };
}

export { FLIGHT_HINT_REQUESTS };

/** Flight routes that make sense for this pair of places, decided offline (0 requests). */
export const flightHintsFor = (from: GeocodeSuggestion, to: GeocodeSuggestion): FlightHint[] =>
  selectFlightHints([from.lat, from.lon], [to.lat, to.lon], { max: FLIGHT_MAX_HINTS });

/**
 * Rail part of an indicative flight trip: origin -> airport station, then (after the airport time, the typical
 * flight and the landing buffer) airport station -> destination. Two requests, only on the user's click; the daily
 * budget is checked first and identical queries come from the cache for free. Null = no rail connection found.
 */
export async function estimateFlightTripVia(
  from: GeocodeSuggestion,
  to: GeocodeSuggestion,
  hint: FlightHint,
  whenIso: string,
  requestDate: string,
  signal?: AbortSignal,
): Promise<FlightEstimate | null> {
  if (planBudget.remaining() < FLIGHT_HINT_REQUESTS) throw new BudgetExceededError();
  return metered(planBudget, async () => {
    const budget = new SearchBudget(FLIGHT_HINT_REQUESTS);
    const opts = { numItineraries: FAST_QUERY_ITINERARIES, maxTransfers: 5, budget, signal };
    const a = hint.from.station;
    const b = hint.to.station;
    const first = pickFirstLeg(allItineraries(await client.plan(`${from.lat},${from.lon}`, `${a.lat},${a.lon}`, whenIso, opts)) as RawItin[], requestDate);
    if (!first) return null;
    const at = egressSearchTime(first.endTime, hint.route.flightMin);
    const secondRaw = allItineraries(await client.plan(`${b.lat},${b.lon}`, `${to.lat},${to.lon}`, at, opts)) as RawItin[];
    const second = pickSecondLeg(secondRaw, Date.parse(at));
    return second ? estimateFlightTrip(first, second, hint.route.flightMin) : null;
  });
}
