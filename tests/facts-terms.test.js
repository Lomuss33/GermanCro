import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import {
  localizeFactDate,
  localizeFactQuantity,
  localizeFactTimeZone,
  localizeFactYear,
  lookupFactTerm,
} from "../src/facts/fact-terms.js";
import { createFactsTranslator } from "../src/facts/localization.js";

test("quantities get localized numbers, words and km²", () => {
  assert.equal(localizeFactQuantity("58.834.800 (Mitte 2025)", "en"), "58,834,800 (mid-2025)");
  assert.equal(localizeFactQuantity("58.834.800 (Mitte 2025)", "hr"), "58.834.800 (sredina 2025.)");
  assert.equal(localizeFactQuantity("ca. 41.0 Mio.", "de"), "ca. 41,0 Mio.");
  assert.equal(localizeFactQuantity("ca. 41.0 Mio.", "en"), "approx. 41.0 million");
  assert.equal(localizeFactQuantity("ca. 1,41 Mrd.", "hr"), "oko 1,41 mlrd.");
  assert.equal(localizeFactQuantity("357.592 km2", "en"), "357,592 km²");
  assert.equal(localizeFactQuantity("ca. 4,31 Billionen EUR (2024)", "en"), "approx. 4.31 trillion EUR (2024)");
  assert.equal(localizeFactQuantity("ca. 452,0 Mio. (1.1.2026)", "en"), "approx. 452.0 million (1 Jan 2026)");
});

test("dates, years and time zones are translated", () => {
  assert.equal(localizeFactDate("3. Oktober", "en"), "3 October");
  assert.equal(localizeFactDate("9. Mai", "hr"), "9. svibnja");
  assert.equal(localizeFactYear("1990 in heutiger Form", "en"), "1990 (current form)");
  assert.equal(localizeFactYear("1993 (Europäische Union)", "hr"), "1993 (Europska unija)");
  assert.equal(localizeFactTimeZone("MEZ / MESZ", "en"), "CET / CEST");
  assert.equal(localizeFactTimeZone("UTC+00:00 bis UTC+02:00", "hr"), "UTC+00:00 do UTC+02:00");
});

test("terms and currencies, including fixes to the German source text", () => {
  assert.equal(lookupFactTerm("Prague", "de"), "Prag");
  assert.equal(lookupFactTerm("Allgau", "de"), "Allgäu");
  assert.equal(lookupFactTerm("Schwarzwald", "en"), "Black Forest");
  assert.equal(lookupFactTerm("Czech koruna (CZK)", "de"), "Tschechische Krone (CZK)");
  assert.equal(lookupFactTerm("Pfund Sterling (GBP)", "hr"), "funta sterlinga (GBP)");
  assert.equal(lookupFactTerm("Bayerischer Landtag", "en"), "Bavarian State Parliament");
  assert.equal(lookupFactTerm("unbekannt", "en"), null);
});

test("comma-separated terms with trailing u. a. translate cleanly in en and hr", () => {
  const locales = JSON.parse(fs.readFileSync(new URL("../locales.json", import.meta.url), "utf8"));
  const forLocale = (lang) => createFactsTranslator({
    t: (path) => path.split(".").reduce((cur, part) => cur?.[part], locales[lang]) ?? path,
    getLocale: () => lang,
    getLocaleBundle: (code = lang) => locales[code],
  });
  const asiaInput = "Chinesisch, Hindi, Arabisch, Japanisch, Indonesisch u. a.";
  assert.equal(forLocale("en").translateFactScalar(asiaInput), "Chinese, Hindi, Arabic, Japanese, Indonesian etc.");
  assert.equal(forLocale("hr").translateFactScalar(asiaInput), "kineski, hindski, arapski, japanski, indonezijski i dr.");
});
