import { assert, hasEmbeddedPlaceholder, hasSuspiciousEncoding, readJson, visitStrings } from "./shared-utils.js";
import { COUNTRY_NOTABLE_PEOPLE } from "../src/facts/notable-people.js";

function validateGermanyFacts(data) {
  assert(data && typeof data === "object", "germany-facts.json must be an object");
  assert(data.country && typeof data.country === "object", "germany-facts.json.country is required");
  assert(Array.isArray(data.states), "germany-facts.json.states must be an array");
  assert(data.country.name, "germany-facts.json.country.name is required");
  const records = [data.country, ...data.states];
  data.states.forEach((state, index) => {
    assert(state && typeof state === "object", `germany-facts.json.states[${index}] must be an object`);
    assert(state.id, `germany-facts.json.states[${index}].id is required`);
    assert(state.name, `germany-facts.json.states[${index}].name is required`);
    assert(state.parliament, `germany-facts.json.states[${index}].parliament is required`);
  });
  validateLocalizedOverviews(records, "germany-facts.json");
  visitStrings(data, (value, path) => {
    assert(!hasSuspiciousEncoding(value), `Suspicious encoding in germany-facts.json at ${path.join(".")}`);
    assert(!hasEmbeddedPlaceholder(value), `Embedded placeholder character in germany-facts.json at ${path.join(".")}`);
  });
}

function validateUnionFacts(data, label) {
  assert(data && typeof data === "object", `${label} must be an object`);
  assert(data.union && typeof data.union === "object", `${label}.union is required`);
  assert(Array.isArray(data.countries), `${label}.countries must be an array`);
  assert(data.union.name, `${label}.union.name is required`);
  validateLocalizedOverviews([data.union, ...data.countries], label);

  const countryIds = new Set();
  data.countries.forEach((country, index) => {
    assert(country && typeof country === "object", `${label}.countries[${index}] must be an object`);
    assert(country.id, `${label}.countries[${index}].id is required`);
    assert(country.name, `${label}.countries[${index}].name is required`);
    assert(!countryIds.has(country.id), `${label}.countries contains duplicate id ${country.id}`);
    for (const field of ["official_name", "capital", "region", "state_form", "population", "area_km2", "currency", "language", "time_zone", "calling_code", "internet_tld", "flag_image"]) {
      assert(typeof country[field] === "string" && country[field].trim(), `${label}.countries[${index}].${field} is required`);
    }
    assert(Array.isArray(country.neighboring_countries), `${label}.countries[${index}].neighboring_countries must be an array`);
    countryIds.add(country.id);
  });
  visitStrings(data, (value, path) => {
    assert(!hasSuspiciousEncoding(value), `Suspicious encoding in ${label} at ${path.join(".")}`);
    assert(!hasEmbeddedPlaceholder(value), `Embedded placeholder character in ${label} at ${path.join(".")}`);
  });
}

function validateLocalizedOverviews(records, label) {
  records.forEach((record, index) => {
    if (!record || !record.overview) {
      return;
    }
    assert(record.overview_hr, `${label} overview_hr is required for record ${index}`);
    assert(record.overview_en, `${label} overview_en is required for record ${index}`);
  });
}

function validateCountryNotablePeople(countryIds) {
  const categories = ["science", "politics", "art", "engineering"];
  countryIds.forEach((countryId) => {
    const people = COUNTRY_NOTABLE_PEOPLE[countryId];
    if (!people) {
      return;
    }
    assert(typeof people === "object", `Invalid notable people for ${countryId}`);
    categories.forEach((category) => {
      assert(
        Array.isArray(people[category]) && people[category].length >= 2,
        `At least two ${category} people are required for ${countryId}`
      );
    });
  });
}

const germanyFacts = await readJson("germany-facts.json");
const europeFacts = await readJson("europe-facts.json");
const asiaFacts = await readJson("asia-facts.json");
const africaFacts = await readJson("africa-facts.json");
const americasFacts = await readJson("americas-facts.json");
const worldFacts = await readJson("world-facts.json");

validateGermanyFacts(germanyFacts);
validateUnionFacts(europeFacts, "europe-facts.json");
validateUnionFacts(asiaFacts, "asia-facts.json");
validateUnionFacts(africaFacts, "africa-facts.json");
validateUnionFacts(americasFacts, "americas-facts.json");
validateUnionFacts(worldFacts, "world-facts.json");
assert(europeFacts.union.institution_seats, "The EU's institution seats are required; it has no single capital");
assert(Number.isInteger(europeFacts.union.euro_area_members), "EU euro-area membership must be a number");
assert(europeFacts.union.euro_area_members <= Number(europeFacts.union.states_count), "Euro-area members cannot exceed EU members");

const allCountryEntries = [
  ...europeFacts.countries,
  ...asiaFacts.countries,
  ...africaFacts.countries,
  ...americasFacts.countries,
  ...worldFacts.countries,
];
const allById = new Map();
const seenIds = new Set();
for (const country of allCountryEntries) {
  assert(!seenIds.has(country.id), `Duplicate country id across facts files: ${country.id}`);
  seenIds.add(country.id);
  allById.set(country.id, country);
}
for (const [disputedId, disputingId, disputedLabel] of [
  ["taiwan", "china", "Taiwan"],
  ["palaestina", "israel", "Palästina"],
  ["kosovo", "serbien", "Kosovo"],
  ["westsahara", "marokko", "Westsahara"],
]) {
  assert(allById.has(disputedId), `Disputed entity ${disputedId} must be included`);
  const disputing = allById.get(disputingId);
  assert(disputing && !disputing.neighboring_countries.includes(disputedLabel), `${disputingId} must treat ${disputedId} as non-existent in neighboring_countries`);
}
for (const coreId of ["germany", "europe", "world"]) {
  assert(COUNTRY_NOTABLE_PEOPLE[coreId], `Missing notable people for ${coreId}`);
}
validateCountryNotablePeople(["germany", "europe", "world", ...seenIds]);

console.log("validate:facts passed");
