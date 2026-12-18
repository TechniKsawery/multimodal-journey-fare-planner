import { fmtDuration, tf, type Dict, type Lang } from '../i18n';
import type { FlightHint, FlightEstimate } from '../../../core/src/routing/flightHints';
import { AIRPORT_AFTER_MIN, AIRPORT_BEFORE_MIN } from '../../../core/src/routing/flightHints';

/** undefined = not asked yet, 'busy' = running, 'none' = no rail connection found, FlightEstimate = result */
export type FlightState = undefined | 'busy' | 'none' | FlightEstimate;

export interface FlightHintsProps {
  hints: FlightHint[];
  states: Record<string, FlightState>;
  requestsPerRun: number;
  budgetLeft: number;
  onRun: (h: FlightHint) => void;
  t: Dict;
  lang: Lang;
}

/**
 * Indicative flights: a direct flight exists on this corridor (source + date in data/flights/flight_routes.json).
 * No prices and no timetable, so the card never ranks or sums anything with the priced rail variants.
 */
export function FlightHints({ hints, states, requestsPerRun, budgetLeft, onRun, t, lang }: FlightHintsProps) {
  if (hints.length === 0) return null;
  return (
    <section class="callout flight-hints" aria-label={t.flightTitle}>
      <b>✈️ {t.flightTitle}</b>
      <p class="small-note">{t.flightIntro}</p>
      {hints.map((h) => {
        const st = states[h.route.id];
        const r = h.route;
        return (
          <div class="flight-hint" key={r.id}>
            <p>
              <b>{tf(lang, 'flightRoute', { from: h.from.city, to: h.to.city, time: fmtDuration(r.flightMin, lang) })}</b>
            </p>
            <p class="small-note">
              {t.flightCarriers}{' '}
              {r.carriers.map((c, i) => (
                <span key={c.iata}>
                  {i > 0 && ', '}
                  <a href={c.url} rel="noopener noreferrer" target="_blank">
                    {c.name}
                  </a>
                </span>
              ))}
              . {t.flightPrice}
            </p>
            <p class="small-note muted">
              <a href={r.source} rel="noopener noreferrer" target="_blank">
                {t.flightSourceLink}
              </a>
              {' · '}
              {tf(lang, 'flightVerified', { date: r.verified })}
            </p>
            {st === undefined && (
              <>
                <p class="small-note">{tf(lang, 'flightHint', { a: h.from.station.name, b: h.to.station.name, n: requestsPerRun })}</p>
                {budgetLeft < requestsPerRun && <p class="small-note">{t.hubNoBudget}</p>}
                <button type="button" class="link-btn" disabled={budgetLeft < requestsPerRun} onClick={() => onRun(h)}>
                  {t.flightRun}
                </button>
              </>
            )}
            {st === 'busy' && <p class="small-note">{t.flightRunning}</p>}
            {st === 'none' && <p class="small-note">{tf(lang, 'flightNone', { a: h.from.station.name, b: h.to.station.name })}</p>}
            {st && st !== 'busy' && st !== 'none' && (
              <p class="small-note">
                {tf(lang, 'flightResult', {
                  total: fmtDuration(st.totalMin, lang),
                  access: fmtDuration(st.accessMin, lang),
                  before: fmtDuration(AIRPORT_BEFORE_MIN, lang),
                  flight: fmtDuration(st.flightMin, lang),
                  after: fmtDuration(AIRPORT_AFTER_MIN, lang),
                  egress: fmtDuration(st.egressMin, lang),
                })}
              </p>
            )}
          </div>
        );
      })}
    </section>
  );
}
