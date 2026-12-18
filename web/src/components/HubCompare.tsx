import { fmtDuration, fmtMoney, tf, type Dict, type Lang } from '../i18n';
import type { HubComparisonRow } from '../search/hubs';

export interface HubCompareProps {
  /** Names of the hubs that would be queried (decided offline). */
  hubs: string[];
  requestsPerRun: number;
  budgetLeft: number;
  busy: boolean;
  /** undefined = not run yet; array = hubs that were queried */
  tried?: string[];
  rows: HubComparisonRow[];
  onRun: () => void;
  t: Dict;
  lang: Lang;
}

function priceDelta(d: number | undefined, t: Dict, lang: Lang): string {
  if (d === undefined) return t.hubNoPrice;
  if (Math.abs(d) < 0.5) return t.hubSame;
  return tf(lang, d < 0 ? 'hubCheaper' : 'hubDearer', { d: fmtMoney(Math.abs(d), 'PLN', lang) });
}

function timeDelta(d: number | undefined, t: Dict, lang: Lang): string {
  if (d === undefined || Math.abs(d) < 1) return t.hubSame;
  return tf(lang, d > 0 ? 'hubLonger' : 'hubShorter', { d: fmtDuration(Math.abs(d), lang) });
}

/** On-demand comparison of the same trip through other transfer hubs (it costs routing requests, so never automatic). */
export function HubCompare({ hubs, requestsPerRun, budgetLeft, busy, tried, rows, onRun, t, lang }: HubCompareProps) {
  if (hubs.length === 0) return null;
  const ran = tried !== undefined;
  const canRun = !busy && !ran && budgetLeft >= 2;
  return (
    <section class="callout hub-compare" aria-label={t.hubTitle}>
      <b>{t.hubTitle}</b>
      {!ran && <p class="small-note">{tf(lang, 'hubHint', { hubs: hubs.join(', '), n: requestsPerRun })}</p>}
      {!ran && budgetLeft < 2 && <p class="small-note">{t.hubNoBudget}</p>}
      {!ran && (
        <button type="button" class="link-btn" disabled={!canRun} onClick={onRun}>
          {busy ? t.hubRunning : t.hubRun}
        </button>
      )}
      {ran && rows.length === 0 && <p class="small-note">{tf(lang, 'hubNone', { hubs: tried.join(', ') })}</p>}
      {rows.length > 0 && (
        <>
          <p class="small-note">{t.hubCompareTitle}</p>
          <ul>
            {rows.map((r) => (
              <li key={r.hub}>
                {tf(lang, 'hubRow', {
                  hub: r.hub,
                  price: r.pricePln === undefined ? '—' : fmtMoney(r.pricePln, 'PLN', lang),
                  pd: priceDelta(r.priceDeltaPln, t, lang),
                  time: fmtDuration(r.durationMin, lang),
                  td: timeDelta(r.durationDeltaMin, t, lang),
                })}
              </li>
            ))}
          </ul>
          <p class="muted small-note">{t.hubNote}</p>
        </>
      )}
    </section>
  );
}
