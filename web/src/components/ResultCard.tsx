import { useState } from 'preact/hooks';
import type { Itinerary, Leg, Walk } from '../types';
import { fmtDuration, tf, fmtMoney, type Dict, type Lang } from '../i18n';
import { PriceBadge } from './PriceBadge';

const MODE_ICON = { rail: '🚆', bus: '🚌', local: '🚋', flight: '✈️', walk: '🚶' } as const;

function LegRow({ leg, t, lang }: { leg: Leg; t: Dict; lang: Lang }) {
  const price =
    leg.price !== undefined && leg.currency ? fmtMoney(leg.price, leg.currency, lang) : '—';
  return (
    <li class="leg">
      <div class="leg-time">
        <b>{leg.depart}</b>
        <span>{leg.arrive}</span>
      </div>
      <div class="leg-body">
        <div class="leg-route">
          <span aria-label={t[`mode_${leg.mode}` as keyof Dict] as string}>{MODE_ICON[leg.mode]}</span>{' '}
          {leg.from} → {leg.to}
        </div>
        <div class="muted">{leg.carrier}</div>
        {leg.reason && <div class="note">{t[`reason_${leg.reason}` as keyof Dict] as string}</div>}
        {leg.note && <div class="note">{lang === 'pl' ? leg.note : t.noteOnlyPl}</div>}
        {leg.status === 'unconfirmed' ? (
          <div class="source">{t.unconfirmed_hint}</div>
        ) : (
          <div class="source">
            {t.source}:{' '}
            {leg.sourceUrl && /^https:\/\//.test(leg.sourceUrl) ? (
              <a href={leg.sourceUrl} target="_blank" rel="noopener noreferrer">
                {leg.source}
              </a>
            ) : (
              leg.source
            )}
            {leg.verified && ` · ${t.verified}: ${leg.verified}`}
          </div>
        )}
      </div>
      <div class="leg-price">
        <b>{price}</b>
        <PriceBadge status={leg.status} t={t} />
      </div>
    </li>
  );
}

export function fmtMeters(m: number): string {
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`;
}

function WalkRow({ w, t }: { w: Walk; t: Dict }) {
  return (
    <li class="walk">
      🚶 {t.mode_walk}
      {w.from !== w.to && `: ${w.from} → ${w.to}`} · {w.minutes} {t.minutes}
      {w.meters !== undefined && ` · ${fmtMeters(w.meters)}`}
    </li>
  );
}

/** The BahnCard tip is shown once above the result list (not per variant). */
export function BahnCardTip({ tip, t, lang }: { tip: NonNullable<Itinerary['bahncardTip']>; t: Dict; lang: Lang }) {
  return (
    <p class="note bc-tip">
      💡{' '}
      {t.bcTip(
        tip.name,
        fmtMoney(tip.cardPrice, tip.currency, lang),
        fmtMoney(tip.without, tip.currency, lang),
        fmtMoney(tip.withCard, tip.currency, lang),
        tip.journeysPerYear,
        fmtMoney(tip.savingYear, tip.currency, lang),
      )}
    </p>
  );
}

export function ResultCard({ it, t, lang }: { it: Itinerary; t: Dict; lang: Lang }) {
  const [open, setOpen] = useState(false);
  const first = it.legs[0];
  const last = it.legs[it.legs.length - 1];
  const panelId = `details-${it.id}`;
  const tight = it.transfers.some((x) => x.risk === 'tight');

  const total = it.totalPlnHigh
    ? `${fmtMoney(it.totalPln, 'PLN', lang)} – ${fmtMoney(it.totalPlnHigh, 'PLN', lang)}`
    : fmtMoney(it.totalPln, 'PLN', lang);

  return (
    <article class="card">
      <div class="card-head">
        {it.viaHub && <span class="tag tag-via">{tf(lang, 'hubVia', { hub: it.viaHub })}</span>}
        {it.otherDay && <span class="tag tag-other">{t.otherDayLabel(it.otherDay.date, it.otherDay.offset)}</span>}
        {it.tag && <span class={`tag tag-${it.tag}`}>{t[`tag_${it.tag}` as keyof Dict] as string}</span>}
        <PriceBadge status={it.status} t={t} />
      </div>

      <div class="card-main">
        <div class="times">
          <span class="big">
            {first.depart} → {last.arrive}
            {!!it.arriveDayOffset && it.arriveDayOffset > 0 && <sup class="day-offset"> +{it.arriveDayOffset}</sup>}
          </span>
          <span class="muted">
            {fmtDuration(it.durationMin, lang)} · {t.transfersN(it.transfers.length)}
            {tight && <span class="warn-inline"> · ⚠ {t.tight}</span>}
          </span>
        </div>
        <div class="price">
          {it.noPrice ? (
            <span class="big">{t.noPrice}</span>
          ) : it.partial ? (
            <>
              <span class="partial-label">{t.partial}</span>
              <span class="partial-amount">{t.partialFrom(total)}</span>
              <span class="partial-cover">{t.partialCover(it.pricedLegs ?? 0, it.totalLegs ?? 0)}</span>
            </>
          ) : (
            <span class="big">{total}</span>
          )}
          {it.regularPln && (
            <span class="muted">
              {t.instead} <s>{fmtMoney(it.regularPln, 'PLN', lang)}</s>
            </span>
          )}
        </div>
      </div>

      {!!it.assumptions?.length && (
        <div class="assume" role="note">
          <b>⚠ {t.assumeTitle}</b>
          <ul>
            {it.assumptions.map((k) => (
              <li key={k}>{t[`assume_${k}` as keyof Dict] as string}</li>
            ))}
          </ul>
          <span class="muted">{t.assumeHint}</span>
        </div>
      )}

      <button
        class="toggle"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
      >
        {open ? t.hide : t.details} <span aria-hidden="true">{open ? '▴' : '▾'}</span>
      </button>

      {open && (
        <div id={panelId} class="details">
          <ol class="legs">
            {it.legs.map((leg, i) => (
              <>
                {(it.walks ?? []).filter((w) => w.before === i && i === 0).map((w, k) => <WalkRow key={`w${i}-${k}`} w={w} t={t} />)}
                <LegRow leg={leg} t={t} lang={lang} />
                {it.transfers[i] && (
                  <li class={`transfer ${it.transfers[i].risk}`}>
                    ⏱ {it.transfers[i].place}: {it.transfers[i].minutes} {t.minutes}
                    {it.transfers[i].risk === 'tight' && ` — ${t.tight}`}
                  </li>
                )}
                {(it.walks ?? []).filter((w) => w.before === i + 1).map((w, k) => <WalkRow key={`w${i + 1}-${k}`} w={w} t={t} />)}
              </>
            ))}
          </ol>
        </div>
      )}
    </article>
  );
}
