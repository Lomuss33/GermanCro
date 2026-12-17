# Germancro

**Learn German by typing it — [try it live at germancro.live](https://germancro.live).**

Germancro shows you a Croatian (or English) prompt, you type the German answer, and you get live character-by-character feedback — so spelling and endings stick, not just recognition.

- **1,059 cards across 15 topics** — from everyday basics to IT network, IT operations, and workplace German
- **Built for Croatian speakers** who need German for work, school, and daily life in Germany, with English support
- **Free in the browser**, no account needed; Android version in preparation for Google Play ("Nauci njemacki Germancro")

Built by [Lovro Musić](https://lovro.info), an automation technician and engineering informatics student at THM Gießen working on digital learning systems — Germancro is where that meets language learning.

---

## Development and production

Run `npm ci`, then `npm start` for development. Use `npm run check` for all validation
and tests, `npm run build` to generate the optimized site in `build/`, and
`npm run preview` to inspect it at `http://localhost:3001`.

The Node server binds to `127.0.0.1` by default. Set `HOST` explicitly to allow
connections from another device; the card-writing API has no authentication, so do
not expose that mode to an untrusted network.

See [the architecture guide](docs/ARCHITECTURE.md) for source ownership, CSS ordering,
performance safeguards and deployment. `dist/` is a preserved historical snapshot;
new releases should use the generated `build/` directory. For Android and Google
Play packaging, see the [release guide](docs/ANDROID-RELEASE.md).

Germancro is a browser-based German trainer with Croatian and English support. The learner sees two prompt languages, types the German answer, and gets live character-by-character feedback.

## Current card model

The vocabulary deck now uses a structured card schema:

```json
{
  "de": "das Auto",
  "hr": "auto",
  "en": "car",
  "topic": "vehicles",
  "subcategory": "Nomen",
  "scope": "all"
}
```

Field meanings:

- `de`: German answer the learner types
- `hr`: Croatian prompt
- `en`: English support gloss
- `topic`: top-level content group used for session filtering
- `subcategory`: grammar or content type shown on the card badge
- `scope`: card availability mode

Current built-in topics:

- `basics`
- `vehicles`
- `nature`
- `food`
- `travel`
- `work`
- `health`
- `people`
- `shopping`
- `developertech`
- `itnetwork`
- `agile_stakeholder`
- `it_ops`
- `personal_lms`
- `db_workplace`

Current subcategories:

- `Nomen`
- `Verb`
- `Adjektiv`
- `Adverb`
- `Präposition`
- `Konjunktion`
- `Ausdruck`
- `Satz`

Current scopes:

- `all`: shared card for all three learning modes
- `de`: DE-mode specific
- `hr`: HR-mode specific
- `gb`: GB-mode specific

The shipped deck currently contains 1,059 cards across fifteen built-in topics, mostly shared and a few DE-mode-specific. The four professional workplace topics contain 100 cards each, combining foundational and advanced terminology.

## Quick start

Serve the app over HTTP from the repo root:

```bash
npx serve .
```

Open the local URL shown by the server.

If you want direct writes from the add-card panel, run the local Node server:

```bash
npm start
```

That enables `POST /api/cards` and writes to `cards.user.json`.

## Repo map

```text
index.html        App structure and form controls
app.js            Browser entry point
src/              Modular application, game, facts, layout, UI, and CSS sources
server/           HTTP routing, static asset handler, and persistent card API
shared/           Shared client/server card taxonomy and O(1) duplicate index
tests/            Unit, integration, static-shape, and browser smoke tests
scripts/          Build, module boundary, and JSON dataset validators
cards.json        Main vocabulary dataset
cards.user.json   Optional local extension dataset
locales.json      UI labels for topics, subcategories, and scopes
MAINTAINING.md    Maintainer workflow and change checklist
USER_GUIDE.md     End-user guide for the interface
```

## Adding cards

Use the `Neue Karte hinzufügen` panel in the app and fill in:

- `Topic`: top-level filter group such as `basics`, `developertech`, or `itnetwork`
- `Subcategory`: `Nomen`, `Verb`, `Adjektiv`, and so on
- `Mode`: `all`, `de`, `hr`, or `gb`
- `Deutsch`: exact German answer
- `Kroatisch`: Croatian prompt
- `Englisch`: English support gloss

Save modes:

- `npx serve .`: session-only, with optional `cards.user.json` export
- `npm start`: persistent save into `cards.user.json`

Validation rules:

- all six fields are required
- topic must be supported by `shared/card-schema.js`
- subcategory must be supported by `shared/card-schema.js`
- scope must be `all`, `de`, `hr`, or `gb`
- duplicates are blocked by `de + hr + topic + subcategory + scope`

## Adding new topics or subcategories

If you want to extend the taxonomy itself, update these files together:

1. `shared/card-schema.js`
   Add the new topic to `TOPIC_CONFIG`, or add the new subcategory to `SUBCATEGORY_OPTIONS`. The browser and server both import this shared taxonomy.
2. `locales.json`
   Add labels for the new topic under `topics`, or for the new subcategory under `categories`, in `de`, `hr`, and `en`.
3. `cards.json`
   Add cards that use the new keys.

If the new taxonomy value does not exist in all three places, cards using it will be rejected or shown with broken labels.

## Scope rules

`scope` is future-facing metadata for language-mode-specific content.

- Use `all` for shared vocabulary.
- Use `de`, `hr`, or `gb` only when a card should belong to one learning mode.
- The session pool automatically includes only cards compatible with the current learning mode.

## More docs

- Use [MAINTAINING.md](MAINTAINING.md) for maintainer workflow and smoke testing.
- Use [USER_GUIDE.md](USER_GUIDE.md) for the clickable UI overview.

## Notes

- Static hosting stays read-only.
- Run `npm run check` (also executed in GitHub Actions CI) for dataset validation, unit/server tests, module checks, production build verification, and browser smoke tests.
- Keep JSON files UTF-8 encoded so German and Croatian diacritics stay intact.

## Screenshot

![Germancro full-page screenshot](image.png)
