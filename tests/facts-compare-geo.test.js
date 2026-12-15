import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  CAPITAL_GEO,
  STATE_NAMES,
  STATE_REGIONS,
  bearingDegrees,
  compassPoint,
  distanceKm,
  getCapitalGeo,
  utcOffsetMinutes,
} from "../src/facts/compare-geo.js";

const readJson = async (file) => JSON.parse(await readFile(new URL(`../${file}`, import.meta.url), "utf8"));

test("every pickable state and country has a capital location and a valid time zone", async () => {
  const germany = await readJson("germany-facts.json");
  const europe = await readJson("europe-facts.json");
  const asia = await readJson("asia-facts.json");
  const africa = await readJson("africa-facts.json");
  const americas = await readJson("americas-facts.json");
  const world = await readJson("world-facts.json");
  const ids = [
    ...germany.states,
    ...europe.countries,
    ...asia.countries,
    ...africa.countries,
    ...americas.countries,
    ...world.countries,
  ].map((entry) => entry.id);
  for (const id of ids) {
    const geo = getCapitalGeo(id);
    assert.ok(geo, `missing capital for ${id}`);
    assert.ok(Math.abs(geo.lat) <= 90 && Math.abs(geo.lon) <= 180, `bad coordinates for ${id}`);
    assert.notEqual(utcOffsetMinutes(geo.timeZone), null, `bad time zone for ${id}`);
  }
  for (const state of germany.states) {
    assert.ok(STATE_NAMES[state.id]?.hr && STATE_NAMES[state.id]?.en, `missing names for ${state.id}`);
    assert.ok(STATE_REGIONS[state.region], `missing region label for ${state.region}`);
  }
  assert.equal(Object.keys(CAPITAL_GEO).length, ids.length);
});

test("distance and bearing between capitals", () => {
  const wiesbaden = getCapitalGeo("hessen");
  const beijing = getCapitalGeo("china");
  const km = distanceKm(wiesbaden, beijing);
  assert.ok(km > 7700 && km < 7900, `Wiesbaden–Beijing ${km}`);
  assert.equal(compassPoint(bearingDegrees(wiesbaden, beijing)), 1); // north-east
  const berlin = getCapitalGeo("berlin");
  const munich = getCapitalGeo("bayern");
  assert.ok(Math.abs(distanceKm(berlin, munich) - 504) < 15);
  assert.equal(compassPoint(bearingDegrees(berlin, munich)), 4); // south
});

test("UTC offsets follow the zone's rules", () => {
  const winter = new Date(Date.UTC(2026, 0, 15, 12));
  const summer = new Date(Date.UTC(2026, 6, 15, 12));
  assert.equal(utcOffsetMinutes("Europe/Berlin", winter), 60);
  assert.equal(utcOffsetMinutes("Europe/Berlin", summer), 120);
  assert.equal(utcOffsetMinutes("Asia/Kolkata", winter), 330);
  assert.equal(utcOffsetMinutes("Not/AZone", winter), null);
});
