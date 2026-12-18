// Transitous itineraries -> priced, ranked itineraries for the UI.
// Routing comes from the public Transitous API; prices, transfer safety and the "cheapest / fastest /
// safest" tags come from core/ (the TypeScript port of the Python oracle).
import { truthy } from "../../../core/src/pyCompat";
import type { DiscountProfile } from "../../../core/src/fares/model";
import {
  LegMode,
  isInfeasible,
  makePricedLeg,
  priceKnown,
  priceStatus,
  type Itinerary as CoreItinerary,
  type Leg as CoreLeg,
  type PricedLeg,
} from "../../../core/src/routing/model";
import { itineraryToLegs, type Raw } from "../../../core/src/routing/motis";
import { OTHER_DAY_MAX_DAYS, OTHER_DAY_MAX_VARIANTS, localDate } from "../../../core/src/routing/variants";
import { priceLeg as corePriceLeg } from "../../../core/src/routing/pricing";
import { buildItinerary, pickRecommendations } from "../../../core/src/routing/scoring";
import type { Itinerary, Leg, Mode, PriceStatus, Profile, Transfer, Walk } from "../types";
import { suggestBahncardForItinerary } from "../../../core/src/routing/cardSuggestions";
import { toDiscountProfile } from "./profile";
import { activeAssumptions, type AssumptionKey } from "./assumptions";

/** Assumed trips a year for the BahnCard tip (same default as core/ and the old app). */
export const BAHNCARD_TIP_JOURNEYS = 2;

// Raw Transitous (MOTIS v6) itinerary/leg: only what this adapter reads.
interface TPlace { name: string; lat: number; lon: number; tz?: string }
interface TLeg { mode: string; from: TPlace; to: TPlace; startTime: string; endTime: string; agencyName?: string | null; routeShortName?: string | null; duration?: number; distance?: number }
interface TItinerary { startTime: string; endTime: string; legs: TLeg[]; viaHub?: string }

const RAIL_MODES = new Set(["HIGHSPEED_RAIL", "LONG_DISTANCE", "NIGHT_RAIL", "REGIONAL_FAST_RAIL", "REGIONAL_RAIL", "RAIL"]);
const SOURCE_LABELS: Record<string, string> = {
  international_pl_de: "Taryfa PL–DE (bahn.de, cena od)",
};
const DB_SOURCE_URL = "https://www.bahn.de/faq/pk/angebot/flexpreis";

/** How a leg was priced, for the UI. Lives in breakdown.ui so it survives core/ scoring. */
export interface PriceMeta {
  status: PriceStatus;
  source?: string;
  sourceUrl?: string;
  verified?: string;
  reason?: string;
  note?: string;
}

/** UI warning threshold for a short transfer (minutes). */
export const SHORT_TRANSFER_UI_MIN = 10;

const str = (v: unknown): string | undefined => (typeof v === "string" && v ? v : undefined);

/** Unconfirmed = no amount (unknown price, a km-rate fallback or a placeholder): never summed. */
function unconfirmed(leg: CoreLeg, reason: string, note?: string): PricedLeg {
  const ui: PriceMeta = { status: "unconfirmed", reason, note };
  return makePricedLeg({ leg, amount: 0, currency: "PLN", price_type: "szacunek", breakdown: { cena_nieznana: true, price_verified: false, ui } });
}

/** PKP IC base price from the price list is the MAXIMUM price before promotions: the real price may be lower. */
const isCeilingFare = (pl: PricedLeg): boolean => pl.breakdown["cena_bazowa"] !== undefined && pl.breakdown["cena_bazowa"] !== null;

/** Prices one leg with core/ and classifies the result (official / ceiling / estimate / unconfirmed). */
export function priceOne(leg: CoreLeg, discounts: DiscountProfile): PricedLeg {
  if (leg.mode === LegMode.WALK) return corePriceLeg(leg, discounts);
  let pl: PricedLeg;
  try {
    pl = corePriceLeg(leg, discounts);
  } catch {
    return unconfirmed(leg, "calcError");
  }
  const bd = pl.breakdown;
  if (!priceKnown(pl) || bd["price_verified"] === false || truthy(bd["wartosc_zastepcza"])) {
    return unconfirmed(leg, "coreFallback", str(bd["powod_szacunku"]) ?? (bd["kategoria_pociagu"] ? cleanNote(str(pl.notes)) || undefined : undefined));
  }
  const url = str(bd["zrodlo_url"]) ?? str(bd["zrodlo_url_cennik"]) ?? (pl.carrier === "db" ? DB_SOURCE_URL : undefined);
  const verified = str(bd["data_weryfikacji"]);
  const official = pl.price_type === "oficjalna_taryfa" && !!url && /^https:\/\//.test(url) && !!verified;
  const ui: PriceMeta = {
    status: official ? (isCeilingFare(pl) ? "ceiling" : "official") : "estimate",
    source: url ? new URL(url).hostname : (pl.carrier && SOURCE_LABELS[pl.carrier]) || pl.carrier || undefined,
    sourceUrl: url,
    verified,
    reason: official ? undefined : pl.carrier === "db" ? "dbModel" : !verified ? "noVerifiedDate" : undefined,
    note: cleanNote(pl.notes) || undefined,
  };
  return { ...pl, breakdown: { ...bd, ui } };
}

/** Assumptions (age-only defaults) that this leg's price depends on: the leg is priced again without them and compared. */
export function assumptionsOf(
  leg: CoreLeg,
  priced: PricedLeg,
  discounts: DiscountProfile,
  rules: ReturnType<typeof activeAssumptions>,
): AssumptionKey[] {
  if (leg.mode === LegMode.WALK || rules.length === 0 || metaOf(priced).status === "unconfirmed") return [];
  const out: AssumptionKey[] = [];
  for (const r of rules) {
    if (r.carrier && priced.carrier !== r.carrier) continue;
    const alt = priceOne(leg, r.without(discounts));
    if (priceKnown(alt) && (alt.amount !== priced.amount || alt.currency !== priced.currency)) out.push(r.key);
  }
  return out;
}

const metaOf = (pl: PricedLeg): PriceMeta => (pl.breakdown["ui"] as PriceMeta | undefined) ?? { status: "official" };

/**
 * core/ notes are written for developers too and keep parity with the Python oracle. For the UI, drop the
 * pointers to internal files/fields (never shown to a traveller) without touching the price-relevant text.
 */
export function cleanNote(note: string | undefined): string {
  if (!note) return "";
  return note
    .replace(/\s*[—-]\s*patrz\s+_uwaga_bahncard[\s\S]*?pricing\.py\.?/g, ".")
    .replace(/\s*\(przedział w breakdown\["zakres_cen"\][^)]*\)/g, " (przedział cen widoczny w sumie)")
    .replace(/\s*[—-]\s*patrz pole _zrodlo w data\/fares\/pkp_intercity\.json\./g, ". Źródło: cennik usług przewozowych PKP Intercity (intercity.pl).")
    .replace(/\s*[—-]\s*patrz pole _\w+ w [\w./-]+\.json\./g, ".")
    .replace(/\s*\(Preisstufe A\/B\),\s*patrz\s+data\/fares\/vrr_eezy\.json\./g, " (Preisstufe A/B). Źródło: Preistabelle VRR 2026 (vrr.de).")
    .replace(/,?\s*patrz\s+(?:pełna tabela\s+)?(?:w\s+)?[\w./-]*(?:data|fares)\/[\w./-]+\.json/g, "")
    .replace(/\s*\(?\b[\w./-]*(?:data|routing|fares)\/[\w./-]+\.(?:json|py|ts)\b\)?/g, "")
    .replace(/\bbreakdown\[[^\]]*\]|\b_uwaga_\w+|\bBORDER_CROSSINGS?_PL_DE\b/g, "")
    .replace(/\.\s*\./g, ".")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** Calendar date (YYYY-MM-DD) of an instant in the given time zone. */
function dayKey(iso: string, tz?: string): string {
  const d = new Date(iso);
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  } catch {
    return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  }
}

/** Whole calendar days between departure (local date at the origin) and arrival (local date at the destination). */
export function arriveDayOffset(startIso: string, startTz: string | undefined, endIso: string, endTz: string | undefined): number {
  const a = Date.parse(`${dayKey(startIso, startTz)}T00:00:00Z`);
  const b = Date.parse(`${dayKey(endIso, endTz)}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

function clock(iso: string, tz?: string): string {
  const d = new Date(iso);
  const opts: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit", hour12: false };
  try {
    return new Intl.DateTimeFormat("pl-PL", { ...opts, timeZone: tz }).format(d);
  } catch {
    return new Intl.DateTimeFormat("pl-PL", opts).format(d);
  }
}

function uiMode(raw: TLeg, core: CoreLeg): Mode {
  if (core.mode === LegMode.RAIL) return "rail";
  return raw.mode === "BUS" || raw.mode === "COACH" ? "bus" : "local";
}

const RANK: Record<PriceStatus, number> = { official: 0, ceiling: 1, estimate: 2, unconfirmed: 3 };

function toUiLeg(raw: TLeg, pl: PricedLeg): Leg {
  const meta = metaOf(pl);
  const known = priceKnown(pl) && meta.status !== "unconfirmed";
  const name = [raw.agencyName, raw.routeShortName].filter(Boolean).join(" ") || String(raw.mode);
  return {
    mode: uiMode(raw, pl.leg),
    carrier: name,
    from: raw.from.name,
    to: raw.to.name,
    depart: clock(raw.startTime, raw.from.tz),
    arrive: clock(raw.endTime, raw.to.tz),
    price: known ? pl.amount : undefined,
    currency: known ? (pl.currency === "EUR" ? "EUR" : "PLN") : undefined,
    status: meta.status,
    source: meta.source,
    sourceUrl: meta.sourceUrl,
    verified: meta.verified,
    note: meta.note,
    reason: meta.reason,
  };
}

const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

/** Drops anything from the network that does not have the shape the adapter relies on. */
export function isValidItinerary(it: unknown): it is TItinerary {
  const x = it as TItinerary | null;
  if (!x || !Array.isArray(x.legs) || x.legs.length === 0 || typeof x.startTime !== "string") return false;
  return x.legs.every(
    (l) =>
      !!l &&
      typeof l.mode === "string" &&
      typeof l.startTime === "string" &&
      typeof l.endTime === "string" &&
      !Number.isNaN(Date.parse(l.startTime)) &&
      !Number.isNaN(Date.parse(l.endTime)) &&
      !!l.from &&
      !!l.to &&
      typeof l.from.name === "string" &&
      typeof l.to.name === "string" &&
      finite(l.from.lat) &&
      finite(l.from.lon) &&
      finite(l.to.lat) &&
      finite(l.to.lon),
  );
}

/** Walking sections of an itinerary, read from the answer already fetched (no extra API call). Walks under a minute are dropped. */
export function walksOf(it: TItinerary): Walk[] {
  const walks: Walk[] = [];
  let transitSeen = 0;
  for (const l of it.legs) {
    if (l.mode !== "WALK") {
      transitSeen++;
      continue;
    }
    const secs = typeof l.duration === "number" && Number.isFinite(l.duration) ? l.duration : (Date.parse(l.endTime) - Date.parse(l.startTime)) / 1000;
    const minutes = Math.round(secs / 60);
    if (!(minutes >= 1)) continue;
    const meters = typeof l.distance === "number" && Number.isFinite(l.distance) && l.distance > 0 ? Math.round(l.distance) : undefined;
    walks.push({ before: transitSeen, from: l.from.name, to: l.to.name, minutes, meters });
  }
  return walks;
}

/** Connection without any price (used when pricing fails): legs and times only, everything unconfirmed. */
function plainItinerary(it: TItinerary, index: number): Itinerary | null {
  const transit = it.legs.filter((l) => l.mode !== "WALK");
  if (transit.length === 0) return null;
  const legs: Leg[] = transit.map((raw) => ({
    mode: RAIL_MODES.has(raw.mode) ? "rail" : raw.mode === "BUS" || raw.mode === "COACH" ? "bus" : "local",
    carrier: [raw.agencyName, raw.routeShortName].filter(Boolean).join(" ") || String(raw.mode),
    from: raw.from.name,
    to: raw.to.name,
    depart: clock(raw.startTime, raw.from.tz),
    arrive: clock(raw.endTime, raw.to.tz),
    status: "unconfirmed",
    reason: "calcError",
  }));
  const transfers: Transfer[] = [];
  for (let k = 0; k + 1 < transit.length; k++) {
    const gap = Math.round((Date.parse(transit[k + 1].startTime) - Date.parse(transit[k].endTime)) / 60000);
    transfers.push({ place: transit[k].to.name, minutes: gap, risk: "ok" });
  }
  const dur = Math.round((Date.parse(transit[transit.length - 1].endTime) - Date.parse(transit[0].startTime)) / 60000);
  return { id: `p${index}-${it.startTime}`, viaHub: it.viaHub, legs, transfers, walks: walksOf(it), totalPln: 0, durationMin: dur, status: "unconfirmed", partial: true, noPrice: true, pricedLegs: 0, totalLegs: legs.length, arriveDayOffset: arriveDayOffset(transit[0].startTime, transit[0].from.tz, transit[transit.length - 1].endTime, transit[transit.length - 1].to.tz) };
}

/** Prices every itinerary for the given profile and ranks it with core/. Pure: same input, same output. */
const DAY_MS = 86_400_000;
const dayNumber = (isoDate: string): number => Date.parse(`${isoDate}T00:00:00Z`) / DAY_MS;

/**
 * Same rule as core/ (variants.ts): only connections that depart on the requested day (Warsaw time) count;
 * the service also returns later days. When NOTHING runs that day, the nearest connections of other days
 * (up to OTHER_DAY_MAX_DAYS away, at most OTHER_DAY_MAX_VARIANTS) are shown, clearly marked, with no tags.
 */
export function splitByDay(raw: TItinerary[], requestDate: string): { list: TItinerary[]; other: Map<TItinerary, { date: string; offset: number }> } {
  const day = (it: TItinerary) => localDate(new Date(it.startTime));
  const same = raw.filter((it) => day(it) === requestDate);
  if (same.length > 0 || raw.length === 0) return { list: same, other: new Map() };
  const other = new Map<TItinerary, { date: string; offset: number }>();
  const near = [...raw]
    .filter((it) => it.legs.some((l) => l.mode !== "WALK"))
    .sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime))
    .filter((it) => Math.abs(dayNumber(day(it)) - dayNumber(requestDate)) <= OTHER_DAY_MAX_DAYS)
    .slice(0, OTHER_DAY_MAX_VARIANTS);
  for (const it of near) other.set(it, { date: day(it), offset: dayNumber(day(it)) - dayNumber(requestDate) });
  return { list: near, other };
}

export function buildResults(input: unknown[], profile: Profile, requestDate?: string): Itinerary[] {
  const valid = input.filter(isValidItinerary);
  const { list: raw, other } = requestDate ? splitByDay(valid, requestDate) : { list: valid, other: new Map<TItinerary, { date: string; offset: number }>() };
  const discounts = toDiscountProfile(profile);
  const rules = activeAssumptions(profile);
  const fallbacks: Itinerary[] = [];
  const built = raw.flatMap((it, index) => {
    try {
      const coreLegs = itineraryToLegs(it as unknown as Raw);
      const priced = coreLegs.map((leg) => priceOne(leg, discounts));
      const assumed = priced.map((pl, k) => assumptionsOf(coreLegs[k], pl, discounts, rules));
      const core = buildItinerary(`v${index}`, priced);
      const transit = it.legs.filter((l) => l.mode !== "WALK");
      return [{ index, it, coreLegs, priced, assumed, core, transit }];
    } catch (e) {
      // A pricing problem must never hide the connection itself: show it without a price.
      console.error("pricing failed for itinerary", index, e);
      const p = plainItinerary(it, index);
      if (p) fallbacks.push(p);
      return [];
    }
  });

  // Connections come from the routing engine, so a transfer our own (stricter) minimum calls
  // infeasible is shown with a warning instead of hiding the connection; such ones never get a tag.
  const usable = built.filter((b) => b.transit.length > 0);
  let tags = new Map<CoreItinerary, "cheapest" | "fastest" | "safest">();
  if (usable.length > 0) {
    try {
      const feasible = usable.filter((b) => !isInfeasible(b.core)).map((b) => b.core);
      if (feasible.length === 0) throw new Error("no feasible itinerary");
      const rec = pickRecommendations(feasible);
      const set = (k: string, tag: "cheapest" | "fastest" | "safest") => {
        const c = rec[k];
        if (c && !tags.has(c)) tags.set(c, tag);
      };
      // A "cheapest" tag on a variant without a complete price would mislead: only complete ones get it.
      if (rec["najtansza"] && priceStatus(rec["najtansza"]) === "pelna") set("najtansza", "cheapest");
      set("najszybsza", "fastest");
      if (!rec["najszybsza_bezpieczna"]?.is_safe_fallback) set("najszybsza_bezpieczna", "safest");
    } catch {
      tags = new Map();
    }
  }

  const priced = usable.flatMap((b) => {
    try {
      const ui = toUi(b);
      const od = other.get(b.it);
      if (od) {
        ui.otherDay = od;
        ui.tag = undefined;
      }
      return [ui];
    } catch (e) {
      console.error("mapping failed for itinerary", b.index, e);
      const p = plainItinerary(b.it, b.index);
      return p ? [p] : [];
    }
  });
  return [...priced, ...fallbacks];

  function toUi(b: (typeof usable)[number]): Itinerary {
    const nonWalk = b.priced.filter((pl) => pl.leg.mode !== LegMode.WALK);
    const assumedByLeg = new Map(b.priced.map((pl, k) => [pl, b.assumed[k]] as const));
    const uiLegs = nonWalk.map((pl, k) => {
      const leg = toUiLeg(b.transit[k], pl);
      const a = assumedByLeg.get(pl) ?? [];
      return a.length ? { ...leg, assumptions: a } : leg;
    });
    const assumptions = [...new Set(uiLegs.flatMap((l) => l.assumptions ?? []))];
    const transfers: Transfer[] = [];
    for (let k = 0; k + 1 < nonWalk.length; k++) {
      const a = nonWalk[k].leg;
      const n = nonWalk[k + 1].leg;
      const coreIdx = b.coreLegs.indexOf(a);
      const flagged = b.core.transfer_warnings.some((w) => w.after_leg_index === coreIdx);
      // Gaps are differences of absolute instants, so time zones cannot skew them. core/ flags
      // anything under its conservative 20/30 min estimates (used for the "safest" tag), but
      // nearly every real itinerary has such a transfer, so the UI only warns below
      // SHORT_TRANSFER_UI_MIN and otherwise just shows the minutes.
      const minutes = Math.round((n.depart.getTime() - a.arrive.getTime()) / 60000);
      transfers.push({
        place: a.destination_name,
        minutes,
        risk: flagged && minutes < SHORT_TRANSFER_UI_MIN ? "tight" : "ok",
      });
    }
    const first = nonWalk[0].leg;
    const last = nonWalk[nonWalk.length - 1].leg;
    const known = nonWalk.some((pl) => priceKnown(pl) && metaOf(pl).status !== "unconfirmed");
    const status = uiLegs.reduce<PriceStatus>((w, l) => (RANK[l.status] > RANK[w] ? l.status : w), "official");
    return {
      bahncardTip: bahncardTipFor(b.core, profile),
      viaHub: b.it.viaHub,
      id: `${b.index}-${b.it.startTime}`,
      tag: tags.get(b.core),
      legs: uiLegs,
      ...(assumptions.length ? { assumptions } : {}),
      transfers,
      walks: walksOf(b.it),
      totalPln: b.core.total_price_pln,
      totalPlnHigh: b.core.total_price_pln_high ?? undefined,
      durationMin: Math.round((last.arrive.getTime() - first.depart.getTime()) / 60000),
      status,
      partial: priceStatus(b.core) !== "pelna" || uiLegs.some((l) => l.status === "unconfirmed"),
      noPrice: !known,
      pricedLegs: uiLegs.filter((l) => l.price !== undefined).length,
      totalLegs: uiLegs.length,
      arriveDayOffset: arriveDayOffset(b.transit[0].startTime, b.transit[0].from.tz, b.transit[b.transit.length - 1].endTime, b.transit[b.transit.length - 1].to.tz),
    };
  }
}

/** The best BahnCard worth buying for the DB part of one connection, or undefined (no DB leg, card already owned, not worth it). */
export function bahncardTipFor(core: CoreItinerary, profile: Profile): Itinerary["bahncardTip"] {
  try {
    const owned = profile.bahncard === "none" ? null : profile.bahncard;
    const age = Number.isFinite(profile.age) ? profile.age : null;
    const best = suggestBahncardForItinerary(core, age, BAHNCARD_TIP_JOURNEYS, owned).find((x) => x.rekomendowana);
    if (!best) return undefined;
    return {
      name: best.nazwa.split(" (")[0],
      cardPrice: best.cena_karty,
      without: best.cena_biletu_bez_karty,
      withCard: best.cena_biletu_z_karta,
      currency: best.waluta,
      journeysPerYear: BAHNCARD_TIP_JOURNEYS,
      savingYear: best.oszczednosc_rocznie,
    };
  } catch {
    return undefined;
  }
}
