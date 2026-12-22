import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { createApplicationServer } from "../server/application.js";
import { repoRoot } from "../scripts/shared-utils.js";

const run = promisify(execFile);
const candidates = process.env.CHROME_PATH ? [process.env.CHROME_PATH] : [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
];
let browser;
for (const candidate of candidates) {
  try {
    await fs.access(candidate);
    browser = candidate;
    break;
  } catch {
    // Try the next installed browser.
  }
}
if (!browser) {
  if (process.env.REQUIRE_BROWSER_SMOKE === "1" || process.env.CHROME_PATH) {
    throw new Error("Browser smoke test requires Chrome or Edge");
  }
  console.log("Browser smoke skipped: Chrome or Edge not installed.");
} else {
  const browserArgs = (url, extra = []) => [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    "--virtual-time-budget=5000",
    "--dump-dom",
    ...extra,
    url,
  ];
  const server = createApplicationServer({
    root: path.join(repoRoot, "build"),
    userCardsFile: path.join(repoRoot, "cards.user.json"),
    production: true,
  });
  try {
    await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
    const url = `http://127.0.0.1:${server.address().port}/`;
    const { stdout } = await run(browser, browserArgs(url),
      { timeout: 20000, maxBuffer: 10 * 1024 * 1024 });
    const count = stdout.match(/id="catCount"[^>]*\bdata-available="(\d+)"/)?.[1];
    assert.ok(count && Number(count.replace(/\D/g, "")) > 0,
      "Production startup must load a nonempty card deck");
    assert.match(stdout, /data-topic="basics"/, "Category controls must render");
    assert.match(stdout, /data-picker-mode="(?:germany|europe|asia|africa|americas|world)"/,
      "Facts controls must render");
    const factQueries = [...stdout.matchAll(/<a\b[^>]*class="[^"]*\bfacts-card-link\b[^"]*"[^>]*>/g)]
      .map(([tag]) => tag.match(/\bhref="([^"]+)"/)?.[1])
      .filter(Boolean)
      .map(href => new URL(href).searchParams.get("q"));
    assert.ok(factQueries.length > 0, "Facts cards must render with search links");
    assert.ok(factQueries.some(query =>
      /Deutschland/i.test(query) && /Größte Stadt|Largest city|Najveći grad/i.test(query) && !/Berlin/i.test(query)),
    "Largest-city search must ask about the fact without embedding its answer");
    assert.ok(factQueries.some(query =>
      /Deutschland/i.test(query) && /Zeitzone|Time zone|Vremenska zona/i.test(query) && !/MEZ|MESZ/i.test(query)),
    "Time-zone search must not embed the displayed offset or abbreviation");
    assert.ok(factQueries.some(query =>
      /Deutschland/i.test(query) && /Sprache|Language|Jezik/i.test(query) && !/\bDeutsch\b/i.test(query)),
    "Language search must not embed the displayed language");
    console.log(`Browser smoke passed: production startup loaded ${count} cards.`);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }

  const sourceServer = createApplicationServer({
    root: repoRoot,
    userCardsFile: path.join(repoRoot, "cards.user.json"),
  });
  try {
    await new Promise(resolve => sourceServer.listen(0, "127.0.0.1", resolve));
    const url = `http://127.0.0.1:${sourceServer.address().port}/tests/grammar-reference-browser.html`;
    for (const [label, args] of [["desktop", []], ["mobile", ["--window-size=375,812"]]]) {
      const { stdout } = await run(browser, browserArgs(url, args),
        { timeout: 20000, maxBuffer: 10 * 1024 * 1024 });
      const result = stdout.match(/data-test-result="([^"]+)"/)?.[1];
      assert.equal(result, "pass", `${label} English/Croatian grammar disclosure check: ${result || "did not finish"}`);
    }
    console.log("Browser smoke passed: English and Croatian grammar lessons expand and close at desktop and mobile widths.");
    const quizUrl = `http://127.0.0.1:${sourceServer.address().port}/tests/quiz-continue-browser.html`;
    const quiz = await run(browser, browserArgs(quizUrl, ["--virtual-time-budget=9000"]),
      { timeout: 20000, maxBuffer: 10 * 1024 * 1024 });
    const quizResult = quiz.stdout.match(/data-test-result="([^"]+)"/)?.[1];
    assert.equal(quizResult, "pass", `Quiz continuation check: ${quizResult || "did not finish"}`);
    console.log("Browser smoke passed: delayed quiz continuation and independent controls.");
    const layoutUrl = `http://127.0.0.1:${sourceServer.address().port}/tests/quiz-layout-matrix-browser.html`;
    const layout = await run(browser, browserArgs(layoutUrl),
      { timeout: 20000, maxBuffer: 10 * 1024 * 1024 });
    const layoutResult = layout.stdout.match(/data-test-result="([^"]+)"/)?.[1];
    assert.equal(layoutResult, "pass", `Quiz layout width check: ${layoutResult || "did not finish"}`);
    console.log("Browser smoke passed: fused quiz layout at narrow and desktop widths in three languages.");
    const scrollUrl = `http://127.0.0.1:${sourceServer.address().port}/tests/quiz-scroll-browser.html`;
    const scroll = await run(browser, browserArgs(scrollUrl, ["--virtual-time-budget=40000"]),
      { timeout: 30000, maxBuffer: 10 * 1024 * 1024 });
    const scrollResult = scroll.stdout.match(/data-test-result="([^"]+)"/)?.[1];
    assert.equal(scrollResult, "pass", `Quiz screen position check: ${scrollResult || "did not finish"}`);
    console.log("Browser smoke passed: the quiz screen stays still through a round and its settings header does not overlap.");
    const appearanceUrl = `http://127.0.0.1:${sourceServer.address().port}/tests/footer-appearance-browser.html`;
    for (const [label, args] of [["desktop", []], ["mobile", ["--window-size=375,812"]]]) {
      const appearance = await run(browser, browserArgs(appearanceUrl, args),
        { timeout: 20000, maxBuffer: 10 * 1024 * 1024 });
      const appearanceResult = appearance.stdout.match(/data-test-result="([^"]+)"/)?.[1];
      assert.equal(appearanceResult, "pass", `${label} footer and page appearance check: ${appearanceResult || "did not finish"}`);
      if (label === "mobile") {
        const width = Number(appearance.stdout.match(/data-test-viewport="(\d+)"/)?.[1]);
        assert.ok(width > 0 && width <= 620, `Mobile appearance check needs a narrow viewport, got ${width}`);
      }
    }
    console.log("Browser smoke passed: footer contrast and page appearance at desktop and mobile widths.");
    const welcomeUrl = `http://127.0.0.1:${sourceServer.address().port}/tests/welcome-page-browser.html`;
    const welcome = await run(browser, browserArgs(welcomeUrl),
      { timeout: 20000, maxBuffer: 10 * 1024 * 1024 });
    const welcomeResult = welcome.stdout.match(/data-test-result="([^"]+)"/)?.[1];
    assert.equal(welcomeResult, "pass", `Welcome title navigation check: ${welcomeResult || "did not finish"}`);
    console.log("Browser smoke passed: welcome title stays on the typing page.");
    const navigationUrl = `http://127.0.0.1:${sourceServer.address().port}/tests/activity-navigation-browser.html`;
    for (const [label, args] of [["desktop", []], ["mobile", ["--window-size=375,812"]]]) {
      const navigation = await run(browser, browserArgs(navigationUrl, args),
        { timeout: 20000, maxBuffer: 10 * 1024 * 1024 });
      const navigationResult = navigation.stdout.match(/data-test-result="([^"]+)"/)?.[1];
      assert.equal(navigationResult, "pass", `${label} activity navigation check: ${navigationResult || "did not finish"}`);
    }
    console.log("Browser smoke passed: activity positions and header resistance at desktop and mobile widths.");
    const readingTourUrl = `http://127.0.0.1:${sourceServer.address().port}/tests/reading-tour-browser.html`;
    for (const [label, args] of [["desktop", []], ["mobile", ["--window-size=375,812"]]]) {
      const readingTour = await run(browser, browserArgs(readingTourUrl, [...args, "--virtual-time-budget=12000"]),
        { timeout: 30000, maxBuffer: 10 * 1024 * 1024 });
      const readingTourResult = readingTour.stdout.match(/data-test-result="([^"]+)"/)?.[1];
      assert.equal(readingTourResult, "pass", `${label} reading tour check: ${readingTourResult || "did not finish"}`);
    }
    console.log("Browser smoke passed: reading tour starts from its button, stays pinned and closes calmly.");
    const quizTourUrl = `http://127.0.0.1:${sourceServer.address().port}/tests/quiz-tour-browser.html`;
    for (const [label, args] of [["desktop", []], ["mobile", ["--window-size=375,812"]]]) {
      const quizTour = await run(browser, browserArgs(quizTourUrl, [...args, "--virtual-time-budget=60000"]),
        { timeout: 45000, maxBuffer: 10 * 1024 * 1024 });
      const quizTourResult = quizTour.stdout.match(/data-test-result="([^"]+)"/)?.[1];
      assert.equal(quizTourResult, "pass", `${label} quiz tour check: ${quizTourResult || "did not finish"}`);
    }
    console.log("Browser smoke passed: quiz tour starts from its button and pauses the round while open.");
  } finally {
    await new Promise(resolve => sourceServer.close(resolve));
  }
}
