import { useEffect, useMemo, useState } from 'preact/hooks';
import type { Profile } from '../types';
import { fmtMoney, type Dict, type Lang } from '../i18n';

// core/attractions (about 170 kB of JSON) loads only when the section is opened, so the first screen stays light.
type Svc = typeof import('../../../core/src/attractions/service');
type Att = ReturnType<Svc['getAttractions']>[number];

const CAT_ICON: Record<string, string> = {
  sport: '⚽', turystyka_kultura: '🏛️', rozrywka: '🎡', gastronomia: '🍕', natura: '🌳',
};
const isHttps = (u: string) => /^https:\/\//.test(u);


/** Title shown for a recognised city id ("gelsenkirchen" -> "Gelsenkirchen"). The data covers a whole area under one id. */
const cityLabel = (id: string) => id.charAt(0).toUpperCase() + id.slice(1);

export function Attractions({ destination, profile, t, lang }: { destination: string; profile: Profile; t: Dict; lang: Lang }) {
  const [svc, setSvc] = useState<Svc | null>(null);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());

  // Only the city lookup is needed before opening; we load the module lazily and keep the section hidden for unknown cities.
  useEffect(() => {
    let live = true;
    import('../../../core/src/attractions/service').then(
      (m) => live && setSvc(m),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, []);

  const city = svc ? svc.normalizeCity(destination) : null;
  const list: Att[] = useMemo(() => (svc && city ? svc.getAttractions(city) : []), [svc, city]);
  useEffect(() => setPicked(new Set()), [city]);

  const personal = useMemo(() => {
    if (!svc) return null;
    const student = profile.status !== 'none';
    return svc.makeProfile({
      age: Number.isFinite(profile.age) ? profile.age : null,
      is_student: student,
      documents: student
        ? [{ doc_type: profile.status === 'pupil' ? 'legitymacja_szkolna' : 'legitymacja_studencka', issuing_country: profile.idCountry.toUpperCase() }]
        : [],
    });
  }, [svc, profile]);

  const chosen = useMemo(() => list.filter((a) => picked.has(a.id)), [list, picked]);
  const evals = useMemo(() => {
    if (!svc || !city || chosen.length === 0) return [];
    try {
      return svc.evaluateCityCards(city, chosen, 0, personal);
    } catch (e) {
      console.error('city card evaluation failed', e);
      return [];
    }
  }, [svc, city, chosen, personal]);
  const best = evals.filter((e) => e.is_recommended).sort((a, b) => b.net_savings - a.net_savings)[0];
  const cards = useMemo(() => (svc && city ? svc.getCityCards(city) : []), [svc, city]);

  if (failed || !svc || !city || list.length === 0) return null;

  const toggle = (id: string) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <section class="attractions card" aria-labelledby="attr-h">
      <h2 id="attr-h">
        <button type="button" class="toggle" aria-expanded={open} aria-controls="attr-body" onClick={() => setOpen(!open)}>
          {t.attrTitle} — {cityLabel(city)} <span aria-hidden="true">{open ? '▴' : '▾'}</span>
        </button>
      </h2>
      {open && (
        <div id="attr-body" class="details">
          <p class="muted small-note">{t.attrHint}</p>
          <ul class="attr-list">
            {list.map((a) => {
              const [price, label, gp] = svc.bestPriceForAttraction(a, personal);
              const from = svc.priceFromNote(a, lang);
              const verified = gp ? gp.price_verified : a.price_verified;
              return (
                <li key={a.id}>
                  <label class="filter-toggle">
                    <input type="checkbox" checked={picked.has(a.id)} onChange={() => toggle(a.id)} />
                    <span>
                      <b>{a.name}</b> <span class="muted">{CAT_ICON[a.category] ?? ''} {t[`cat_${a.category}` as keyof Dict] as string}</span>
                    </span>
                  </label>
                  <div class="muted small-note">{svc.localizedDescription(a, lang)}</div>
                  <div class="small-note">
                    {a.price_is_from && `${t.attrFrom} `}
                    <b>{fmtMoney(price, a.currency, lang)}</b>
                    {gp && <span class="muted"> · {label}</span>}
                    {' · '}
                    <span class={verified ? 'ok' : 'warn-inline'}>{verified ? t.attrPriceVerified : t.attrPriceUnverified}</span>
                    {gp && isHttps(gp.source_url) && (
                      <>
                        {' · '}
                        <a href={gp.source_url} target="_blank" rel="noopener noreferrer">{t.source}</a>
                        {gp.verified_date && ` (${t.verified}: ${gp.verified_date})`}
                      </>
                    )}
                    {!gp && isHttps(a.official_url) && (
                      <>
                        {' · '}
                        <a href={a.official_url} target="_blank" rel="noopener noreferrer">{t.source}</a>
                      </>
                    )}
                  </div>
                  {from && <div class="muted small-note">{from}</div>}
                </li>
              );
            })}
          </ul>

          {cards.length > 0 && (
            <div class="callout" role="status" aria-live="polite">
              <b>{t.attrCardsTitle}</b>
              {chosen.length === 0 ? (
                <p class="small-note">{t.attrPickHint}</p>
              ) : best ? (
                <p>
                  {t.attrCardBest(
                    best.card_name,
                    best.variant.name,
                    fmtMoney(best.card_price, best.currency, lang),
                    fmtMoney(best.net_savings, best.currency, lang),
                  )}
                  {!best.variant.price_verified && <span class="warn-inline"> · {t.attrCardPriceUnverified}</span>}
                </p>
              ) : (
                <p>{t.attrNoCard}</p>
              )}
              {chosen.length > 0 && best && best.unverified_discount_attraction_ids.length > 0 && (
                <p class="small-note muted">{t.attrUnverifiedN(best.unverified_discount_attraction_ids.length)}</p>
              )}
              {chosen.length > 0 && <p class="small-note muted">{t.attrNoTransit}</p>}
              <ul class="small-note">
                {cards.map((c) => (
                  <li key={c.id}>
                    {c.name}
                    {isHttps(c.existence_source_url) && (
                      <>
                        {' · '}
                        <a href={c.existence_source_url} target="_blank" rel="noopener noreferrer">{t.source}</a>
                        {c.existence_verified_date && ` (${t.verified}: ${c.existence_verified_date})`}
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
