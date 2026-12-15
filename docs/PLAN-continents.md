# Plan: Asien, Afrika, Amerika (final)

Goal: cover every big country of the world in the facts panel, the
comparison and the quiz, while keeping Deutschland, Europa and Welt.

## Decisions

| Question | Decision |
|---|---|
| Tabs | Deutschland · Europa · Asien · Afrika · Amerika · Welt |
| What "Welt" is | Every country in the app mixed (Europe, Asia, Africa, Americas, Oceania). Oceania (3 countries) is too small for its own tab and lives in Welt. |
| Which countries | Every country with more than 5 million people or more than 250,000 km². |
| Borderline cases | Russia and Turkey stay in Europa; Kazakhstan goes to Asien, Egypt to Afrika. The USA is one country in Amerika. |
| Disputed states | Left out (Taiwan, Palestine, Kosovo, Western Sahara), so the quiz never takes a side. |
| Notable people | Filled for the biggest countries first; the section hides where it is empty. |
| Quiz records | Per list as now; the old "world" record stays with the new Welt mix. |

## Lists

Bold: already in the app (the current 32-country world list).

**Asien (36, 23 new)**
- East: **China**, **Japan**, **Südkorea**, **Mongolei**, Nordkorea
- South: **Indien**, **Pakistan**, **Bangladesch**, Nepal, Sri Lanka, Afghanistan
- Southeast: **Indonesien**, **Thailand**, **Vietnam**, Philippinen, Myanmar, Malaysia, Kambodscha, Laos, Singapur
- Central: **Kasachstan**, Usbekistan, Turkmenistan, Kirgisistan, Tadschikistan
- West: **Iran**, **Saudi-Arabien**, Irak, Jemen, Syrien, Jordanien, Israel, Vereinigte Arabische Emirate, Oman, Aserbaidschan, Libanon

**Afrika (42, 34 new)**
- North: **Ägypten**, **Algerien**, **Libyen**, **Sudan**, Marokko, Tunesien
- West: **Nigeria**, Ghana, Elfenbeinküste, Senegal, Mali, Burkina Faso, Niger, Guinea, Benin, Togo, Sierra Leone, Mauretanien, Liberia
- Central: **DR Kongo**, Kamerun, Tschad, Zentralafrikanische Republik, Angola, Republik Kongo, Gabun
- East: **Äthiopien**, Kenia, Tansania, Uganda, Somalia, Südsudan, Ruanda, Burundi, Madagaskar, Mosambik, Malawi, Sambia, Simbabwe
- South: **Südafrika**, Namibia, Botswana

**Amerika (20, 11 new)**
- North: **Kanada**, **USA**, **Mexiko**
- Central and Caribbean: Guatemala, Honduras, Nicaragua, El Salvador, Costa Rica, Kuba, Dominikanische Republik, Haiti
- South: **Brasilien**, **Argentinien**, **Kolumbien**, **Peru**, **Venezuela**, **Chile**, Ecuador, Bolivien, Paraguay

**Ozeanien, in Welt (3, 1 new)**: **Australien**, **Neuseeland**, Papua-Neuguinea

Total: 69 new countries, 137 in Welt.

## What each new country needs

1. An entry in its list file, with the fields every country has today: capital, region, form of state, population, area, currency, language, time zone, calling code, internet ending, landlocked, neighbours, languages, time zones, and a flag from flagcdn.
2. An overview in German, Croatian and English, in the current four-sentence style (history, state, economy, sights).
3. Its name in all three languages (`locales.json` → `facts.names.countries`).
4. The capital's coordinates and time zone (`src/facts/compare-geo.js`), for distances and clocks in the comparison.
5. Its form of state in three languages (`src/facts/localization.js`).
6. An official link (`src/facts/config.js`).
7. Notable people: up to 4 groups × 3 (`src/facts/notable-people.js`). This is optional per the decision above.

Facts, names and coordinates come from Wikidata, so they are sourced and consistent. The overviews are written, not copied.

## Files

| File | Holds |
|---|---|
| `asia-facts.json` | Asien |
| `africa-facts.json` | Afrika |
| `americas-facts.json` | Amerika |
| `world-facts.json` | Ozeanien plus the UN header; Welt = all lists merged at load |

Each file loads only when its tab (or Welt) is opened. The new countries add about 160 KB raw (about 45 KB gzipped), loaded lazily.

## Steps (each committed after `npm run check`)

1. **Structure, no new data.**
   - The six tabs (one row on desktop, 3 × 2 on phones), with simple continent outlines like Europe's.
   - The loaders and the generic list handling: the code that checks for `"world"` becomes "a country list".
   - The quiz and the comparison across all lists, and the build and validator for the new files.
   - The 32 current world countries move to their continent files.

   The site works after this step with today's countries.
2. **Amerika data** (11 countries).
3. **Asien data** (23).
4. **Afrika data** (34).
5. **Papua-Neuguinea**, notable people for the biggest new countries, and tests: every country has three names, coordinates, a flag and a known region.

The quiz needs no change beyond step 1. Its levels already pick wrong answers by region, and bigger lists make "hard" (neighbours as wrong answers) a real test.
