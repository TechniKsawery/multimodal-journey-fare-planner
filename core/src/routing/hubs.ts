// Candidate transfer hubs for "compare the same trip through another node" (e.g. PL -> DE through Berlin Hbf
// vs. Frankfurt (Oder)). Rail only, as StopRef (name + coordinates, no volatile MOTIS ids).
// Which hubs are worth a request is decided HERE, offline, so the app spends no routing queries on hubs that
// cannot make sense (wrong direction, next to the origin or destination, too short a trip).
import { haversineKm } from "./motis";
import type { StopRef } from "./transitousClient";

export interface TransferHub {
  /** Stable key (not shown). */
  id: string;
  ref: StopRef;
}

const hub = (id: string, name: string, lat: number, lon: number): TransferHub => ({ id, ref: { name, lat, lon } });

/** Big interchange stations on and around the PL <-> DE corridors. */
export const TRANSFER_HUBS: readonly TransferHub[] = [
  hub("berlin", "Berlin Hbf", 52.5251, 13.3694),
  hub("ffo", "Frankfurt (Oder)", 52.3358, 14.5467),
  hub("poznan", "Poznań Główny", 52.4019, 16.9125),
  hub("warszawa", "Warszawa Centralna", 52.2289, 21.0033),
  hub("wroclaw", "Wrocław Główny", 51.0988, 17.0364),
  hub("szczecin", "Szczecin Główny", 53.4188, 14.5509),
  hub("cottbus", "Cottbus Hbf", 51.7582, 14.3213),
  hub("dresden", "Dresden Hbf", 51.0402, 13.732),
  hub("hannover", "Hannover Hbf", 52.3766, 9.741),
];

/** Below this straight-line distance a trip is local: no hub comparison. */
export const HUB_MIN_TRIP_KM = 150;
/** A hub nearer than this to the origin or the destination is "the same place", not a transfer node. */
export const HUB_MIN_DISTANCE_KM = 40;
/** origin -> hub -> destination may be at most this much longer than the straight line (stricter than the 1.5 of the oracle). */
export const HUB_MAX_DETOUR_RATIO = 1.25;
/** At most this many hubs are queried per comparison (each is 2 /plan requests). */
export const HUB_MAX_COUNT = 2;

export type Coords = readonly [number, number];

export interface HubChoice {
  hub: TransferHub;
  /** (origin->hub + hub->destination) / (origin->destination), >= 1. */
  detourRatio: number;
}

/**
 * Hubs worth trying for origin -> destination, best (smallest detour) first; at most `max`.
 * A hub whose name matches an endpoint (case-insensitive) is skipped as well.
 */
export function selectHubs(origin: Coords, destination: Coords, opts: { max?: number; exclude?: readonly string[]; hubs?: readonly TransferHub[] } = {}): HubChoice[] {
  const direct = haversineKm(origin[0], origin[1], destination[0], destination[1]);
  if (!(direct >= HUB_MIN_TRIP_KM)) return [];
  const skip = new Set((opts.exclude ?? []).map((s) => s.toLowerCase()));
  const picked: HubChoice[] = [];
  for (const h of opts.hubs ?? TRANSFER_HUBS) {
    if (skip.has(h.ref.name.toLowerCase())) continue;
    const a = haversineKm(origin[0], origin[1], h.ref.lat, h.ref.lon);
    const b = haversineKm(h.ref.lat, h.ref.lon, destination[0], destination[1]);
    if (a < HUB_MIN_DISTANCE_KM || b < HUB_MIN_DISTANCE_KM) continue;
    const ratio = (a + b) / direct;
    if (ratio > HUB_MAX_DETOUR_RATIO) continue;
    picked.push({ hub: h, detourRatio: ratio });
  }
  picked.sort((x, y) => x.detourRatio - y.detourRatio || x.hub.id.localeCompare(y.hub.id));
  return picked.slice(0, opts.max ?? HUB_MAX_COUNT);
}
