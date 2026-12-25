import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ASSET_REV } from "../src/config/app.js";
import { markPageReady, whenPageReady } from "../src/core/page-ready.js";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

test("texts and words are fetched ahead under exactly the address the app asks for", () => {
  const html = read("index.html");
  const app = read("src/bootstrap/init-app.js");
  const ahead = [...html.matchAll(/<link rel="preload" as="fetch" crossorigin href="([^"]+)">/g)]
    .map(([, href]) => href.replaceAll("&amp;", "&"));
  const asked = ["locales.json", "cards.json"].map((file) => {
    const [, address] = app.match(new RegExp(`fetchJson\\("(${file}[^"]*)", [^)]*tries`));
    return `${address}${address.includes("?") ? "&" : "?"}v=${ASSET_REV}`;
  });
  assert.deepEqual(ahead, asked);
});

test("the start does not pull in the code of the reading and the countries page", () => {
  const app = read("src/bootstrap/init-app.js");
  assert.doesNotMatch(app, /from "\.\.\/(facts|reading)\/controller\.js/);
  assert.match(app, /import\("\.\.\/facts\/controller\.js/);
  assert.match(app, /import\("\.\.\/reading\/controller\.js/);
});

test("work for a page waits for its code, then runs at once", async () => {
  const done = [];
  whenPageReady("quiz", () => done.push("early"));
  assert.deepEqual(done, []);
  markPageReady("quiz");
  whenPageReady("quiz", () => done.push("late"));
  assert.deepEqual(done, ["late"]);
  await Promise.resolve();
  assert.deepEqual(done, ["late", "early"]);
});
