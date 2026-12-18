// "Orientacyjny lot": podpowiedź, że na trasie origin -> destination da się przejechać kolej + lot + kolej.
// BEZ cen i BEZ rozkładu lotów (zasada projektu: nie zgadujemy cen). Lista tras to data/flights/flight_routes.json,
// każda trasa ma źródło i datę weryfikacji. Co jest warte zapytania, rozstrzygamy OFFLINE (0 zapytań do Transitous);
// zapytania (dojazd + odjazd z lotniska) robi dopiero warstwa web, na kliknięcie.
import file from "../../../data/flights/flight_routes.json";
import { haversineKm } from "./motis";
import {
  MIN_TRANSFER_MINUTES_FLIGHT_TO_RAIL,
  MIN_TRANSFER_MINUTES_RAIL_TO_FLIGHT,
} from "./transfers";
import type { StopRef } from "./transitousClient";

export interface FlightEnd {
  iata: string;
  city: string;
  /** Stacja kolejowa przy lotnisku (albo dworzec obsługujący lotnisko), z której/do której liczymy kolej. */
  station: StopRef;
}

export interface FlightCarrier {
  iata: string;
  name: string;
  url: string;
}

export interface FlightRoute {
  id: string;
  a: FlightEnd;
  b: FlightEnd;
  flightMin: number;
  carriers: FlightCarrier[];
  source: string;
  verified: string;
  sourceNote: string;
}

type Raw = (typeof file)["trasy"][number];
const end = (e: Raw["a"]): FlightEnd => ({ iata: e.iata, city: e.miasto, station: e.stacja });

export const FLIGHT_ROUTES: readonly FlightRoute[] = file.trasy.map((r) => ({
  id: r.id,
  a: end(r.a),
  b: end(r.b),
  flightMin: r.czas_lotu_min,
  carriers: r.przewoznicy.map((c) => ({ iata: c.iata, name: c.nazwa, url: c.url })),
  source: r.zrodlo,
  verified: r.data_weryfikacji,
  sourceNote: r.uwaga_zrodla ?? "",
}));

/** Trips shorter than this (straight line) are not worth a flight. */
export const FLIGHT_MIN_TRIP_KM = 400;
/** Airport station at most this far from the origin / destination (same radius as routing/airports.py). */
export const FLIGHT_MAX_ACCESS_KM = 200;
/** Both rail legs together may be at most this share of the straight line, otherwise the flight is only a detour. */
export const FLIGHT_MAX_RAIL_SHARE = 0.6;
/** At most this many flight hints are shown for one search (each costs 2 /plan requests, only on click). */
export const FLIGHT_MAX_HINTS = 2;
/** /plan requests one flight hint costs when the user asks for the rail part. */
export const FLIGHT_HINT_REQUESTS = 2;

export type Coords = readonly [number, number];

export interface FlightHint {
  route: FlightRoute;
  /** Airport end near the origin (rail goes origin -> its station) and near the destination. */
  from: FlightEnd;
  to: FlightEnd;
  /** Straight-line km origin -> from.station and to.station -> destination. */
  accessKm: number;
  egressKm: number;
}

/**
 * Flight routes worth showing for origin -> destination, smallest rail share first; at most `max`.
 * Pure geometry, 0 requests. A route works in both directions.
 */
export function selectFlightHints(
  origin: Coords,
  destination: Coords,
  opts: { max?: number; routes?: readonly FlightRoute[] } = {},
): FlightHint[] {
  const direct = haversineKm(origin[0], origin[1], destination[0], destination[1]);
  if (!(direct >= FLIGHT_MIN_TRIP_KM)) return [];
  const km = (c: Coords, s: StopRef): number => haversineKm(c[0], c[1], s.lat, s.lon);
  const out: FlightHint[] = [];
  for (const route of opts.routes ?? FLIGHT_ROUTES) {
    let best: FlightHint | null = null;
    for (const [from, to] of [[route.a, route.b], [route.b, route.a]] as const) {
      const accessKm = km(origin, from.station);
      const egressKm = km(destination, to.station);
      if (accessKm > FLIGHT_MAX_ACCESS_KM || egressKm > FLIGHT_MAX_ACCESS_KM) continue;
      if (accessKm + egressKm > FLIGHT_MAX_RAIL_SHARE * direct) continue;
      if (!best || accessKm + egressKm < best.accessKm + best.egressKm) best = { route, from, to, accessKm, egressKm };
    }
    if (best) out.push(best);
  }
  out.sort((x, y) => x.accessKm + x.egressKm - (y.accessKm + y.egressKm) || x.route.id.localeCompare(y.route.id));
  return out.slice(0, opts.max ?? FLIGHT_MAX_HINTS);
}

/** Minutes at the airport before the flight (walk to the terminal, check-in, security) and after landing (core buffers). */
export const AIRPORT_BEFORE_MIN = MIN_TRANSFER_MINUTES_RAIL_TO_FLIGHT;
export const AIRPORT_AFTER_MIN = MIN_TRANSFER_MINUTES_FLIGHT_TO_RAIL;

/** When to search the rail part after the flight: arrival at the airport + airport time + typical flight + landing buffer. */
export function egressSearchTime(accessEndIso: string, flightMin: number): string {
  const ms = Date.parse(accessEndIso) + (AIRPORT_BEFORE_MIN + flightMin + AIRPORT_AFTER_MIN) * 60_000;
  return new Date(ms).toISOString();
}

export interface FlightEstimate {
  /** Door-to-door minutes (waiting for the next train after landing included); no real flight timetable behind it. */
  totalMin: number;
  accessMin: number;
  egressMin: number;
  flightMin: number;
}

/** Rough door-to-door time from the two rail itineraries (as start/end ISO times) and the typical flight time. */
export function estimateFlightTrip(
  access: { startTime: string; endTime: string },
  egress: { startTime: string; endTime: string },
  flightMin: number,
): FlightEstimate {
  const min = (a: string, b: string): number => Math.round((Date.parse(b) - Date.parse(a)) / 60_000);
  return {
    totalMin: min(access.startTime, egress.endTime),
    accessMin: min(access.startTime, access.endTime),
    egressMin: min(egress.startTime, egress.endTime),
    flightMin,
  };
}
