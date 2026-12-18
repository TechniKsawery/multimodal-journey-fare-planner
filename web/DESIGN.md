English | Polski: [Polish version](DESIGN.pl.md)

# PWA UI design (web/)

Goal: clear and lightweight, equally good on desktop and on a phone. We do not duplicate
`research/ui-projekt.md` in full: from it we take the 3 price statuses, source + date
and the ID-card warning; the rest is simplified.

## Principles
1. **The first screen shows only what is needed**: route, date, one collapsed "Profile" row, the search button. Discounts and BahnCard live in the expandable profile (remembered in localStorage).
2. **A result card = 3 pieces of information**: times and duration with transfers, price (with a range), one status. Everything else (segments, sources, verification dates, notes) is behind the "Details and sources" button.
3. **The price status is always visible**: `✓ Official tariff` / `≈ Estimate` / `? Unconfirmed`: icon + text, never colour alone. The card shows the weakest status among its segments.
4. **We do not guess prices**: a segment without a price shows "—", the total is labelled "Partial total" and sorts last in the price ranking (it never wins as "cheapest").
5. **Responsive**: a single column up to 900 px; from 900 px a left panel (form, sticky) plus a right-hand list of results. The same components, no separate mobile view.
6. **Lightweight**: Preact, no UI libraries, plain CSS (~2 kB gzip), JS about 11 kB gzip. No external images or fonts (system font).
7. **Accessibility**: touch targets >= 44 px, a "Skip to results" link, `aria-expanded`, visible focus, `prefers-reduced-motion`, contrast in both themes.
8. **Theme**: Auto (system) / light / dark, CSS tokens on `:root`.

## What is sample data
`src/data.ts` holds sample data with a visible banner. Wiring in `core/` (the port of the pricing engine) is a separate task; the view contract is `src/types.ts` (`Itinerary`, `Leg`, `PriceStatus`).

## To do later
Place autocomplete, DE/ES/FR/NL translations (currently PL/EN), an "another day" section, attractions and city cards, manifest and Service Worker (the scope of the PWA skeleton).

## What is switched on (the bar above the results)
Above the results list sits a bar with the active settings: a green `✓` chip = discount/BahnCard counted in the prices, a grey dashed `○` = switched off. The "Change in profile" button opens and scrolls to the profile. This shows at a glance what affects the prices, what does not, and where to change it.
