import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getCapitalGeo, utcOffsetMinutes } from "../src/facts/compare-geo.js";
import { getPlaceContext, parseFactNumber } from "../src/facts/insights.js";
import { createFactsTranslator } from "../src/facts/localization.js";

const read = (file) => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), "utf8"));
const CONTINENTS = ["europe", "asia", "africa", "americas"];
const countries = [...CONTINENTS, "world"].flatMap((list) => (
  read(`${list}-facts.json`).countries.map((country) => ({ list, ...country }))
));
const byName = new Map(countries.map((country) => [country.name, country]));

test("every member of the EU, the euro area, Schengen and NATO carries its label", () => {
  const membersOf = (label) => countries.filter(({ id }) => (
    getPlaceContext("country", id, "de").some((badge) => badge.label === label)
  ));
  // Without Germany, which has a list of its own; NATO also without the
  // United Kingdom, which the site shows as its four parts.
  assert.equal(membersOf("EU").length, 26);
  assert.equal(membersOf("Eurozone").length, 20);
  assert.equal(membersOf("Schengen").length, 28);
  assert.equal(membersOf("NATO").length, 30);
});

// Serbia, Morocco and Israel are shown as they see their own borders; see
// scripts/validate-facts.js.
const OWN_VIEW = ["Kosovo → Serbien", "Westsahara → Marokko", "Palästina → Israel", "Serbien → Albanien"];

test("countries of the continents name each other as neighbours", () => {
  const oneWay = countries.filter(({ list }) => list !== "world").flatMap((country) => (
    country.neighboring_countries
      .filter((name) => byName.has(name) && !byName.get(name).neighboring_countries.includes(country.name))
      .map((name) => `${country.name} → ${name}`)
  ));
  assert.deepEqual(oneWay.filter((pair) => !OWN_VIEW.includes(pair)), []);
});

test("a neighbour is called what it is called everywhere else", () => {
  const bundles = read("locales.json");
  for (const locale of ["de", "hr", "en"]) {
    const translator = createFactsTranslator({
      t: (key) => key, getLocale: () => locale, getLocaleBundle: (other) => bundles[other || locale],
    });
    for (const country of countries) {
      for (const name of country.neighboring_countries.filter((item) => byName.has(item))) {
        assert.equal(translator.translateFactList([name])[0], bundles[locale].facts.names.countries[byName.get(name).id], `${country.id} ${locale}`);
      }
    }
  }
});

test("the clock of a capital fits the time zone in its facts", () => {
  for (const country of countries) {
    const { timeZone } = getCapitalGeo(country.id);
    const offsets = ["2026-01-15T12:00Z", "2026-07-15T12:00Z"].map((date) => utcOffsetMinutes(timeZone, new Date(date)));
    const listed = [...country.time_zone.matchAll(/UTC(?:([+-])(\d\d):(\d\d))?/g)]
      .map(([, sign, hours = 0, minutes = 0]) => (sign === "-" ? -1 : 1) * (Number(hours) * 60 + Number(minutes)));
    assert.ok(
      offsets.some((offset) => offset >= Math.min(...listed) && offset <= Math.max(...listed)),
      `${country.id}: ${country.time_zone}, clock ${offsets}`,
    );
  }
});

test("population and area are numbers that can be compared", () => {
  for (const country of countries) {
    assert.ok(parseFactNumber(country.population), country.id);
    assert.ok(parseFactNumber(country.area_km2), country.id);
  }
});
