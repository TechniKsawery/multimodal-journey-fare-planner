/** Status ceny: odpowiada zasadzie projektu "nigdy nie zgaduj cen". */
export type PriceStatus = 'official' | 'ceiling' | 'estimate' | 'unconfirmed';

export type Mode = 'rail' | 'bus' | 'local' | 'flight' | 'walk';

export interface Leg {
  mode: Mode;
  carrier: string;
  from: string;
  to: string;
  depart: string; // HH:MM
  arrive: string; // HH:MM
  /** brak kwoty = nie znamy ceny (nie wliczamy do sumy) */
  price?: number;
  currency?: 'PLN' | 'EUR';
  status: PriceStatus;
  /** wymagane gdy status !== unconfirmed */
  source?: string;
  sourceUrl?: string;
  verified?: string; // YYYY-MM-DD
  note?: string;
  /** klucz powodu braku/niepewności ceny (tekst w i18n); gdy brak, cena jest w pełni potwierdzona */
  reason?: string;
  /** Age-only discount assumptions this leg's price rests on (keys of `assume_*` in i18n). */
  assumptions?: string[];
}

export interface Transfer {
  place: string;
  minutes: number;
  risk: 'ok' | 'tight';
}

/** A walking section from the routing answer (access to the first stop, change between stops, egress). */
export interface Walk {
  /** Index of the leg this walk precedes; legs.length = after the last leg. */
  before: number;
  from: string;
  to: string;
  minutes: number;
  /** Straight from the answer; absent when the service gave no distance. */
  meters?: number;
}

export interface Itinerary {
  id: string;
  tag?: 'cheapest' | 'fastest' | 'safest';
  legs: Leg[];
  /** Union of the legs' assumptions, shown once as a warning on the result. */
  assumptions?: string[];
  transfers: Transfer[];
  /** Walking sections (not priced, not counted in legs). */
  walks?: Walk[];
  totalPln: number;
  /** górna granica, gdy któryś odcinek ma widełki */
  totalPlnHigh?: number;
  regularPln?: number;
  durationMin: number;
  /** najsłabszy status spośród odcinków */
  status: PriceStatus;
  /** true = suma obejmuje tylko odcinki ze znaną ceną */
  partial?: boolean;
  /** true = żaden odcinek nie ma znanej ceny (nie pokazujemy sumy 0) */
  noPrice?: boolean;
  /** ile odcinków ma znaną cenę / ile jest wszystkich (bez dojść pieszo) */
  pricedLegs?: number;
  totalLegs?: number;
  /** Calendar days between the departure date and the arrival date (0 = same day, 1 = next day, ...). */
  arriveDayOffset?: number;
  /** Set when the connection is NOT on the requested day (shown only when nothing runs that day). */
  otherDay?: { date: string; offset: number };
  /** Name of the transfer hub this variant was built through ("compare through other hubs"); absent for direct results. */
  viaHub?: string;
  /** BahnCard worth buying for the DB part of this connection (estimate: Flexpreis upper bound, assumed trips a year). */
  bahncardTip?: { name: string; cardPrice: number; without: number; withCard: number; currency: string; journeysPerYear: number; savingYear: number };
}

export interface Profile {
  status: 'none' | 'student' | 'pupil';
  idCountry: 'pl' | 'de';
  age: number;
  bahncard: 'none' | '25' | '50' | '100';
  /** Holds a Deutschlandticket (optional: profiles saved earlier have no such field). */
  deutschlandticket?: boolean;
  /** Citizenship (optional): only steers the eligibility warnings, never a price. undefined = not given. */
  citizenship?: 'PL' | 'UE' | 'poza_UE';
  /** Manual choices from "More options": DiscountProfile field -> value; they win over defaults derived from age/status. */
  overrides?: Record<string, boolean | string>;
}
