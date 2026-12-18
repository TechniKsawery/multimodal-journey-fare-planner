English | Polski: this index is bilingual; the documents listed below are working records written in Polish.

# `research/` — audits and UI research (dated working records)

These are point-in-time documents from October 2026. They are kept as the project's history and are **not** maintained:
the code, the data and the English documentation in the repository root are the current source of truth. Where a finding
below was fixed later, the fix is in the code, not in these files.

| File (Polish) | Date | What it contains |
|---|---|---|
| [`audyt-calosci.md`](audyt-calosci.md) | 2026-10-14 | Compliance audit of the whole product: `fares/` code and `data/fares/*.json`, `routing/`, `flights/`, `common/`, `api/`, `app.py`, `ui_helpers.py`, `i18n/`, `tests/` (attractions module excluded). |
| [`audyt-taryf-db.md`](audyt-taryf-db.md) | 2026-10-14 | Audit of the DB price calculator and of the translations (`fares/`, `routing/pricing.py`, `card_suggestions.py`, `i18n/`, `attractions/`, `places/`). |
| [`ui-przeglad.md`](ui-przeglad.md) | 2026-10-13 | Review of the Streamlit interface (`app.py`) for clarity for a pupil or student travelling PL ↔ DE. |
| [`ui-projekt.md`](ui-projekt.md) | October 2026 | UI/UX design document (mock-ups and screen specification) for the PL ↔ DE journey search; builds on `ui-przeglad.md`. The current PWA design rules are in [`web/DESIGN.md`](../web/DESIGN.md). |

Some of these documents were produced with the help of an AI assistant (Gemini or Claude) and reviewed by the project owner;
see the "Use of AI" section of the root [`README.md`](../README.md).
