import path from "node:path";

import { assert, fileExists, readText, repoRoot } from "../scripts/shared-utils.js";

function stripUrlVersion(specifier) {
  return specifier.split("?")[0].split("#")[0];
}

const html = await readText("index.html");
async function readStyles(file) {
  const source = await readText(file);
  const imports = [...source.matchAll(/@import "([^"]+)";/g)];
  if (!imports.length) return source;
  return (await Promise.all(imports.map(([, specifier]) => readStyles(path.posix.join(path.posix.dirname(file), stripUrlVersion(specifier)))))).join("");
}
const css = await readStyles("style.css");
const normalizedCss = css.replace(/\r\n/g, "\n");
const onboardingCss = await readStyles("onboarding.css");
const normalizedOnboardingCss = onboardingCss.replace(/\r\n/g, "\n");
const visualEffectsCss = (await readText("src/styles/visual-effects.css")).replace(/\r\n/g, "\n");
const appSource = (await Promise.all([
  "src/bootstrap/init-app.js",
  "src/game/category-panel.js",
  "src/game/answer-guide-ui.js",
  "src/game/input-controller.js",
  "src/game/weak-cards.js",
  "src/facts/controller.js",
  "src/facts/localization.js",
  "src/facts/view-renderer.js",
  "src/config/app.js",
  "src/ui/language-flags.js",
  "src/ui/feedback-effects.js",
  "src/ui/install-guide.js",
  "src/ui/static-ui.js",
  "src/authoring/card-authoring.js",
  "src/layout/viewport-controller.js",
].map(readText))).join("\n");
const tourSource = (await Promise.all([
  "src/onboarding/first-run-tour.js",
  "src/onboarding/tour-copy.js",
  "src/onboarding/welcome-card-anchor.js",
].map(readText))).join("\n");

for (const id of [
  "heroStage",
  "mainCard",
  "gameArea",
  "answer",
  "skipCardBtn",
  "hintBtn",
  "newGameBtn",
  "factsContent",
  "onboardingDialog",
  "onboardingTitle",
  "onboardingPrimaryBtn",
  "onboardingSecondaryBtn",
  "onboardingSettingsBtn",
  "tutorialReplayBtn",
]) {
  assert(html.includes(`id="${id}"`), `index.html is missing required id="${id}"`);
}

const scriptMatch = html.match(/<script type="module" src="([^\"]+)"><\/script>/);
assert(scriptMatch, "index.html must include a module script entry");
assert(html.includes('href="onboarding.css?'), "index.html must load the onboarding stylesheet");

for (const { language, label, flagCode } of [
  { language: "en", label: "English", flagCode: "gb.svg" },
  { language: "de", label: "German", flagCode: "de.svg" },
  { language: "hr", label: "Croatian", flagCode: "hr.webp" },
]) {
  assert(
    html.includes(`data-learning-language="${language}"`),
    `index.html is missing the ${language} learning-language option`,
  );
  assert(
    html.includes(`<span class="onboarding-language-name">${label}</span>`),
    `The ${language} learning-language option must show its full name`,
  );
  assert(
    html.includes(
      `<img class="onboarding-language-flag language-flag-icon language-flag-icon--${language}" src="assets/flags/language/${flagCode}" alt="" decoding="async" aria-hidden="true">`,
    ),
    `The ${language} learning-language option must use the real flag image above the name`,
  );
}
for (const emoji of ["🇬🇧", "🇩🇪", "🇭🇷"]) {
  assert(!html.includes(emoji), `Onboarding must not depend on platform emoji glyph ${emoji}`);
}
assert(!html.includes("B/H/S"), "The onboarding popup must not use the B/H/S label");
assert(
  html.includes(
    '<span data-brand-segment="de">Ger</span><span data-brand-segment="en">man</span><span data-brand-segment="hr">Cro</span>',
  ),
  "The onboarding brand must expose the Ger/man/Cro language segments",
);
assert(
  html.includes('class="onboarding-replay-note-lead"') &&
    html.includes('class="onboarding-replay-note-pink"'),
  "The onboarding tip must expose separate lead-in and pink-button text styling",
);
assert(
  html.indexOf('id="sliderUnitLabel"') < html.indexOf('id="sliderLabel"') &&
    html.indexOf('id="sliderLabel"') < html.indexOf('id="sessionSizeSlider"'),
  "The rounds control must place its value between the label and slider",
);

assert(tourSource.includes("setLearningMode(nextLanguage)"), "Popup language controls must change the learning mode");
assert(tourSource.includes("syncBrandAccent(nextLanguage)"), "Popup language controls must update the matching brand accent");
assert(tourSource.includes("function renderReplayNote(note)"), "The onboarding tip must support styled localized text");
assert(tourSource.includes('finish("settings")'), "Popup settings control must close with the settings action");
assert(tourSource.includes("function advanceTour()"), "Onboarding controls must share one safe advance path");
assert(tourSource.includes('finish("played")'), "The welcome Play button must retain its mouse-click action");
for (const target of [
  'data-onboarding-target="prompt-main"',
  'data-onboarding-target="prompt-secondary"',
  'data-onboarding-target="answer-input"',
  'data-onboarding-target="answer-guide"',
  'data-onboarding-target="answer-actions"',
  'data-onboarding-target="round-settings"',
]) {
  assert(html.includes(target), `index.html is missing stable onboarding target ${target}`);
}
assert(tourSource.includes('dialog.addEventListener("keydown"'), "Onboarding keyboard handling must stay scoped to the dialog");
assert(tourSource.includes('event.key === "Escape"'), "Escape must close onboarding");
assert(
  tourSource.includes('if (event.key === "ArrowLeft")') &&
    tourSource.includes("function goToPreviousTourStep()"),
  "Tour must go back with the left arrow",
);
assert(tourSource.includes('event.key === "ArrowRight"'), "Tour must advance with the right arrow");
assert(tourSource.includes('event.key === " "'), "Tour must advance with the Space key");
assert(!tourSource.includes('document.addEventListener("keydown"'), "Onboarding must not capture document-wide key events");
assert(
  appSource.includes("async function loadFactsOnDemand()") &&
    appSource.includes("void loadFactsOnDemand();") &&
    !appSource.includes("const factsPromise = Promise.all("),
  "Optional facts must start eagerly outside the critical app boot Promise",
);
assert(
  appSource.includes("initPageScrollAssist") && appSource.includes("shouldPause: () => onboardingPending"),
  "Panel scroll assistance must be initialized and stay inactive during onboarding",
);
assert(
  !normalizedCss.includes("content-visibility: auto"),
  "Dynamic panels must not be culled while scrolling",
);
assert(appSource.includes("const FETCH_TIMEOUT_MS = 7000"), "Startup requests must have a bounded timeout");
assert(
  onboardingCss.includes(".onboarding-dialog:not([open])"),
  "A closed onboarding dialog must always be removed from layout",
);
assert(
  normalizedOnboardingCss.includes(".onboarding-dialog.is-card-start.is-welcome .onboarding-panel {\n  position: absolute;") &&
    normalizedOnboardingCss.includes("overflow-y: auto;") &&
    normalizedOnboardingCss.includes("overscroll-behavior-y: auto;"),
  "Welcome-panel scrolling must chain to the page at its boundaries instead of trapping vertical gestures",
);
const welcomeCss = (await readText("src/styles/welcome.css")).replace(/\r\n/g, "\n");
assert(
  !tourSource.includes("Wortarten:") &&
    tourSource.includes("onboarding-primary-strip is-top") && tourSource.includes("onboarding-primary-strip is-bottom") &&
    welcomeCss.includes("linear-gradient(115deg, var(--cta-from) 0%, var(--cta-mid) 52%, var(--cta-to) 100%)"),
  "The start button shows word types without a label and uses the selected language colours",
);
assert(
  /#onboardingDialog:not\(\.is-card-start\.is-welcome\) :is\([^)]*\.onboarding-primary-hint[^)]*\.onboarding-primary-strip[^)]*\.onboarding-primary-settings[^)]*\)\s*\{\s*display: none;/s.test(welcomeCss),
  "The shared primary button must not show the launch-card summary on tour steps (\"Next\" / \"Start\")",
);
const vibrantCss = await readText("src/styles/vibrant.css");
assert(
  (await readText("color-polish.css")).includes('@import "./src/styles/vibrant.css";') &&
    (await readText("src/styles/index.css")).includes('@import "./vibrant.css";') &&
    /\.new-game-btn \{\s*background: var\(--v-gradient\) !important;/.test(vibrantCss) &&
    /body\[data-learning-mode="hr"\] \{[^}]*--v-accent: #ff3048;/s.test(vibrantCss),
  "The page palette must load in dev and build and give START the learning language's gradient",
);
assert(
  (await readText("color-polish.css")).includes('@import "./src/styles/touch-targets.css";') &&
    (await readText("src/styles/index.css")).includes('@import "./touch-targets.css";') &&
    (await readText("src/styles/touch-targets.css")).includes("@media (pointer: coarse)"),
  "Small game controls must get comfortable touch hit areas in dev and build",
);
assert(
  (await readText("src/styles/theme.css")).includes("body.layout-phone-portrait > .facts-panel { --facts-overview-inline-bleed: 0px; }"),
  "Phone facts sections must not bleed past the screen edge",
);
assert(
  !tourSource.includes("has-dot") && !tourSource.includes("onboarding-primary-strip-link")
    && tourSource.includes("allTopicsLabel") && tourSource.includes("allClassesLabel") &&
    !(await readText("src/styles/welcome.css")).includes("has-dot") &&
    /\.onboarding-primary-strip \{[^}]*justify-content: space-evenly;/.test(await readText("src/styles/welcome.css")),
  "The start button spreads word types and topics evenly over the full width without separators, and shows the All labels when everything is selected",
);
assert(
  (await readText("src/bootstrap/init-app.js")).includes("initLanguageDockAutoHide(") &&
    (await readText("src/styles/touch-targets.css")).includes(".language-dock.is-scroll-hidden"),
  "The floating language dock steps aside while scrolling down on phones",
);
const welcomeAnchorSource = await readText("src/onboarding/welcome-card-anchor.js");
assert(
  /removeProperty\("--onboarding-card-height"\);\s*const naturalHeight = Math\.ceil\(cardHost\.getBoundingClientRect\(\)\.height\)/.test(welcomeAnchorSource),
  "The welcome card must re-measure the game card's natural height, so an early measurement cannot leave an empty bottom",
);
assert(
  /#mainCard \.answer-guide \.answer-guide-note:empty \{\s*visibility: hidden;/.test(await readText("src/styles/10-mobile-keyboard.css")),
  "The answer note keeps its line when empty, so typing a mistake does not change the card height",
);
assert(
  tourSource.includes("data-available") || tourSource.includes("dataset.available"),
  "The start-button round count must be capped by the cards the current filters offer",
);
const resultStyles = await readStyles("src/styles/09-facts-refinements.css");
assert(
  !/#mainCard\.is-session-ended\s*>\s*\.session-end\s*\{[^}]*overflow:\s*clip/s.test(resultStyles),
  "Session results must not clip content that needs scrolling",
);
assert(
  resultStyles.includes(".session-end-actions > :is(.session-settings-btn, .restart-btn)") &&
    resultStyles.includes("margin: 0 !important;") &&
    resultStyles.includes("grid-template-columns: minmax(0, 1fr);"),
  "Session-end actions must align consistently and stack safely on narrow screens",
);
assert(
  html.includes('role="region" aria-labelledby="sessionEndLabel"') &&
    appSource.includes("sessionEndEl?.focus({ preventScroll: true });"),
  "Completing a session must expose and focus the results region",
);
assert(
  appSource.includes("window.visualViewport?.addEventListener(\"resize\", scheduleKeyboardViewportSync") &&
    appSource.includes("navigator.virtualKeyboard?.addEventListener?.(\"geometrychange\", scheduleKeyboardViewportSync)") &&
    appSource.includes("getVirtualKeyboardInset(layoutHeight)") &&
    appSource.includes("keyboard-viewport-reset") &&
    appSource.includes('inputEl?.addEventListener("input"') &&
    appSource.includes("scheduleKeyboardReveal(32);") &&
    appSource.includes("revealGameSurfaceForKeyboard();") &&
    appSource.includes("scrollScrollableElementBy(gameArea, delta, behavior)") &&
    appSource.includes("scrollScrollableElementBy(document.scrollingElement || document.documentElement, remainingDelta, behavior)"),
  "Mobile keyboard mode must preserve both prompt rows and reveal the answer surface",
);
assert(
  appSource.includes("function renderLiveWpm()") &&
    /function updateRoundTimer\(\) \{[^}]*\}\s*renderLiveWpm\(\);/.test(appSource) &&
    !/body\.layout-phone-portrait\.is-keyboard-visible[^{]*\.stats-bar\s*\{[^}]*display:\s*none/.test(normalizedCss) &&
    normalizedCss.includes("body.layout-phone-portrait #mainCard .stats-bar {"),
  "Live WPM stats must stay visible while the keyboard is open, with the same compact metrics on phones",
);
assert(
  html.includes(".app-loader { position: fixed; inset: 0; z-index: 30; background: #000; }") &&
    html.includes("class=\"app-loader-stage\"") &&
    /\.app-loader-stage \{[^}]*opacity: 1;/.test(normalizedCss) &&
    /\.app-loader \{[^}]*background: #000;/.test(normalizedCss) &&
    !html.includes("app-loader-aurora") &&
    normalizedCss.includes("@keyframes loaderZoomIn") &&
    normalizedCss.includes("@keyframes loaderWordIn") &&
    normalizedCss.includes("@keyframes loaderFlagSlice") &&
    appSource.includes("APP_LOADER_READ_MS"),
  "The loader must stay pure OLED black from the first frame, zoom its wordmark in and hold the tagline long enough to read",
);
assert(
  normalizedCss.includes("@media (max-width: 480px) and (max-height: 700px)") &&
    normalizedCss.includes("body.layout-phone-portrait #answerGuide.answer-guide .round-timer") &&
    normalizedCss.includes("body.layout-phone-portrait #mainCard .answer-guide-foot"),
  "Short phones must keep the skip and hint controls above the on-screen keyboard",
);
assert(
  !/body\.layout-phone-portrait\.is-keyboard-visible[^{]*\{[^}]*(height|max-height|min-height|flex|grid-template-rows|padding)/.test(normalizedCss),
  "Keyboard mode must not resize the game: the hero, card, prompt and answer keep their closed-keyboard layout",
);
assert(
  tourSource.includes('else if (reason !== "settings" && closingActivity === "typing")') &&
    appSource.includes('settingsPanel?.querySelector("button:not(:disabled), input:not(:disabled)")?.focus({ preventScroll: true });'),
  "Opening settings from onboarding must keep focus in settings, and only the typing tour returns to the game input",
);
assert(
  normalizedOnboardingCss.includes("pointer-events: auto"),
  "Startup language flag images must remain mouse-targetable",
);
assert(
  normalizedOnboardingCss.includes(".onboarding-brand span.is-accent"),
  "The onboarding brand must style the selected language segment",
);
assert(
  normalizedOnboardingCss.includes("grid-template-columns: repeat(3, minmax(0, 1fr));") &&
    normalizedOnboardingCss.includes(".onboarding-feedback-key > span:nth-child(2)") &&
    normalizedOnboardingCss.includes(".onboarding-feedback-key > span:nth-child(3)"),
  "The Step 3 feedback key must keep its three aligned responsive columns",
);
assert(
  normalizedOnboardingCss.includes("color: #7dd3fc;") &&
    normalizedOnboardingCss.includes("justify-content: space-between;") &&
    normalizedOnboardingCss.includes(".onboarding-language-label-letter.is-space"),
  "The onboarding language label must distribute individual letters across the full width",
);
assert(
  normalizedOnboardingCss.includes(".onboarding-dialog.is-welcome .onboarding-settings-btn"),
  "The startup settings button must have a welcome-popup layout rule",
);
assert(
  normalizedOnboardingCss.includes(".onboarding-dialog.is-welcome .onboarding-primary-btn {\n  grid-column: 2;\n  grid-row: 1 / span 2;\n  min-height: 96px;"),
  "The welcome Start learning button must be twice the base action height",
);
assert(
  normalizedOnboardingCss.includes(".onboarding-dialog.is-welcome .onboarding-settings-btn {\n  grid-column: 1;\n  grid-row: 1;\n  min-height: 72px;"),
  "The welcome Tour button must use the middle action height",
);
assert(
  normalizedOnboardingCss.includes(".onboarding-secondary-btn {\n  border: 1px solid rgba(255, 150, 184, 0.72);") &&
    normalizedOnboardingCss.includes(".onboarding-secondary-btn {\n  border: 1px solid rgba(255, 150, 184, 0.72);\n  background: linear-gradient(180deg, rgba(255, 150, 184, 0.25), rgba(255, 150, 184, 0.13));\n  color: var(--accent);"),
  "The Tour button must match the pink tutorial replay styling",
);
assert(
  normalizedOnboardingCss.includes(".onboarding-settings-btn,\n.onboarding-back-btn {\n  border: 1px solid rgba(255, 255, 255, 0.22);"),
  "The startup Settings button must keep the neutral secondary style",
);
assert(
  normalizedOnboardingCss.includes(".tutorial-replay-btn") &&
    normalizedOnboardingCss.includes("background: linear-gradient(180deg, rgba(255, 150, 184, 0.25), rgba(255, 150, 184, 0.13));") &&
    normalizedOnboardingCss.includes(".onboarding-replay-note-pink"),
  "The page Tutorial button and popup tip must share the pink treatment",
);
assert(
  appSource.includes('reason === "settings"') && appSource.includes("settingsPanel?.scrollIntoView"),
  "The startup settings control must scroll to the settings panel",
);
assert(
  appSource.includes('dataset.onboardingTarget = "category-preview"') &&
    appSource.includes("const previewRows = rows.slice(0, 3)") &&
    appSource.includes("updateOnboardingCategoryPreviewTarget"),
  "Step 4 must measure the first three responsive category rows",
);
assert(
  tourSource.includes("const minimumTargetTop") &&
    tourSource.includes("const maximumTargetBottom") &&
    tourSource.includes('behavior: "auto"'),
  "Tour steps must scroll their targets high enough to place the panel below",
);
assert(
  tourSource.includes('dialog.classList.remove("is-welcome", "is-tour")'),
  "Closing onboarding must clear its presentation mode classes",
);
assert(
  onboardingCss.includes(".onboarding-back-btn.is-hidden ~ .onboarding-primary-btn"),
  "The first tutorial step must expand its Next button when Back is hidden",
);
assert(
  tourSource.includes("const tutorialLanguage = resolveTutorialLanguage"),
  "Tutorial copy language must be resolved independently from browser preferences",
);
assert(
  !tourSource.includes("ONBOARDING_LANGUAGE_STORAGE_KEY"),
  "Tutorial copy language must not be persisted from learning-language button clicks",
);
assert(
  appSource.includes("alwaysShow: true"),
  "The launch onboarding must reopen on every browser refresh",
);
assert(
  appSource.includes("window.clearTimeout(pendingLanguageSwitchTimer);") &&
    appSource.includes("const languageSwitchToken = ++pendingLanguageSwitchToken;") &&
    appSource.includes("if (languageSwitchToken !== pendingLanguageSwitchToken) return;"),
  "Learning-language switches must cancel stale delayed updates to avoid race conditions",
);
assert(
  tourSource.includes("function syncCardStartHeight()") &&
    tourSource.includes('window.addEventListener("resize", () => {') &&
    tourSource.includes("syncCardStartHeight();"),
  "The card-start onboarding height must resync on viewport changes",
);
assert(
  tourSource.includes("const panelRect = panel.getBoundingClientRect();") &&
    tourSource.includes('inputRect.left - panelRect.left') &&
    tourSource.includes('state === "welcome" && isCardStart()') &&
    tourSource.includes("resizeObserver.observe(target)"),
  "Welcome language choices must stay anchored to the panel through responsive reflows",
);
assert(
  visualEffectsCss.includes("left: 0;\n  right: 0;") &&
    visualEffectsCss.includes("padding-inline: max(12px, env(safe-area-inset-left)) max(12px, env(safe-area-inset-right));") &&
    visualEffectsCss.includes("grid-template-columns: repeat(3, minmax(0, 1fr));") &&
    normalizedOnboardingCss.includes("#onboardingDialog.is-card-start.is-welcome .onboarding-language-group {\n  width: 100% !important;") &&
    normalizedOnboardingCss.includes("#onboardingDialog.is-card-start.is-welcome .onboarding-language-btn {\n  width: 100% !important;"),
  "Welcome language choices must fill the same balanced inner width with or without title promotion",
);

for (const flagEntity of ["&#127469;&#127479;", "&#127468;&#127463;", "&#127465;&#127466;"]) {
  assert(!html.includes(flagEntity), `index.html still contains native flag emoji entity ${flagEntity}`);
}

for (const className of ["language-flag-icon--de", "language-flag-icon--hr", "language-flag-icon--en"]) {
  assert(normalizedCss.includes(`.${className}`), `style.css is missing .${className}`);
}
for (const [className, color] of [
  ["language-flag-icon--de", "#ffce00"],
  ["language-flag-icon--hr", "#0055ba"],
  ["language-flag-icon--en", "#c8102e"],
]) {
  assert(
    normalizedCss.includes(`.${className} {\n  border-width: 2px;\n  border-color: ${color};`),
    `style.css is missing the 2px ${color} border for .${className}`,
  );
}

const buttonStatesCss = await readText("src/styles/button-states.css");
assert(
  (await readText("color-polish.css")).includes("button-states.css") && (await readText("src/styles/index.css")).includes("button-states.css"),
  "button-states.css must load in both the dev and build stylesheet chains",
);
assert(buttonStatesCss.includes("@media (hover: hover)") && buttonStatesCss.includes(":active:not(:disabled)"), "buttons need pointer-only hover and a press state");
assert(buttonStatesCss.includes("outline-color: var(--v-focus) !important"), "focus rings share one colour");
assert(buttonStatesCss.includes("selectionBadgeIn") && buttonStatesCss.includes(".active::before"), "selected topics and word types need a check badge");
assert(
  (await readText("src/styles/vibrant.css")).includes(".cat-btn.active:not(.mixed) :is(.cat-btn-icon, .cat-btn-label)"),
  "selected topic labels must stay white on the dark tint",
);

assert(appSource.includes('document.addEventListener("touchstart", () => {}, { passive: true })'), "iOS needs a touch listener for :active press styles");
assert(
  appSource.includes("if (!normalizeAnswer(inputEl.value)) {") && appSource.includes("nudgeEmptyAnswer();"),
  "an empty Enter must nudge the answer field instead of scoring a mistake",
);

const pointerCss = await readText("src/styles/pointer-and-selection.css");
assert(
  (await readText("color-polish.css")).includes("pointer-and-selection.css") && (await readText("src/styles/index.css")).includes("pointer-and-selection.css"),
  "pointer-and-selection.css must load in both stylesheet chains",
);
assert(
  /html \{[^}]*cursor: default;[^}]*caret-color: transparent;/.test(pointerCss) && pointerCss.includes("cursor: text;\n  caret-color: auto;"),
  "only editable fields may show the text cursor and caret",
);

assert(
  (await readText("color-polish.css")).includes("compact.css") && (await readText("src/styles/index.css")).includes("compact.css"),
  "compact.css must load in both stylesheet chains",
);

assert(
  /--v-progress-spectrum:[^;]*#ffc400[^;]*#12c2e6[^;]*#ff7a1a/.test(await readText("src/styles/vibrant.css")),
  "the round progress bar must reveal the multi-colour spectrum, not one language gradient",
);

const gameFxCss = await readText("src/styles/game-fx.css");
const feedbackJs = await readText("src/ui/feedback-effects.js");
assert(
  (await readText("color-polish.css")).includes("game-fx.css") && (await readText("src/styles/index.css")).includes("game-fx.css"),
  "game-fx.css must load in both stylesheet chains",
);
assert(
  feedbackJs.includes("FEEDBACK_BURST_SYMBOLS") && gameFxCss.includes("@keyframes fxEmojiFloat") && !gameFxCss.includes("fxGlitch"),
  "answer bursts are calm emoji arcs rising out of the answer field, without the neon glitch",
);
assert(
  feedbackJs.includes("export function celebrateSessionEnd") && feedbackJs.includes('visible.setAttribute("aria-hidden", "true")')
    && (await readText("src/bootstrap/init-app.js")).includes("celebrateSessionEnd({"),
  "the finished round must count its score up with the ticking digits hidden from screen readers",
);
assert(
  gameFxCss.includes('html[data-effects="reduced"]') && gameFxCss.includes("@media (prefers-reduced-motion: reduce)"),
  "game event effects must respect reduced effects and reduced motion",
);

assert(
  /#answerGuide\.answer-guide \.answer-guide-note \{[^}]*position: absolute;[^}]*left: calc\(var\(--guide-tab-left/.test(await readText("src/styles/compact.css"))
    && (await readText("src/bootstrap/init-app.js")).includes('initGuideTabGap(document.getElementById("answerGuide"))'),
  "the answer note must sit in the guide's tab row between the Tip (left) and Skip (right) tabs",
);

const settingsPanelCss = await readText("src/styles/settings-panel.css");
assert(
  (await readText("color-polish.css")).includes("settings-panel.css") && (await readText("src/styles/index.css")).includes("settings-panel.css")
    && /difficulty-panel button\[data-diff="easy"\]\.active[^{]*\{[^}]*background: linear-gradient/.test(settingsPanelCss)
    && settingsPanelCss.includes("--fill-to") && settingsPanelCss.includes("--round-fill: linear-gradient(90deg, var(--v-from"),
  "settings: per-difficulty selected colours, rounds track filled in the language gradient, loaded in both chains",
);
assert(
  (await readText("src/game/category-panel.js")).includes("round-ticks") && (await readText("src/game/category-panel.js")).includes("ROUND_LOCK_ICON")
    && /\.slider-label:not\(#_\) \{[^}]*margin: 0 0 0 calc\(var\(--thumb\) \/ 2/.test(settingsPanelCss),
  "rounds row: value rides in the thumb, tap-to-jump ruler, bare padlock switch",
);
const footerCss = await readText("src/styles/footer.css");
const localesJson = JSON.parse(await readText("locales.json"));
assert(
  (await readText("color-polish.css")).includes("footer.css") && (await readText("src/styles/index.css")).includes("footer.css")
    && footerCss.includes(".site-footer-btn") && !footerCss.includes("clip-path: polygon") && !footerCss.includes("conic-gradient")
    && /id="siteFooterLink"/.test(html) && /id="siteFooterContact"/.test(html) && /<a[^>]*href="https:\/\/github\.com\/[^"]*"[^>]*id="siteFooterGithub"/.test(html) && /id="siteFooterTop"/.test(html)
    && !/site-footer-(wordmark|lang|legal|headline)/.test(html) && /id="siteFooterTitle"/.test(html) && footerCss.includes(".site-footer-title")
    && (await readText("src/bootstrap/init-app.js")).includes("initSiteFooter(")
    && ["de", "hr", "en"].every((lang) => typeof localesJson[lang].footer?.top === "string" && typeof localesJson[lang].footer?.contact === "string"),
  "site footer: four controls (site, contact, GitHub, back to top) and the GerManCro title, localized, loaded in both chains",
);
const factsViewSource = await readText("src/facts/view-renderer.js");
assert(
  (await readText("src/facts/localization.js")).includes("lookupFactTerm(")
    && factsViewSource.includes("translateFactQuantity(") && factsViewSource.includes("translateFactDate(") && factsViewSource.includes("translateFactTimeZone("),
  "facts data: list items, capitals, quantities, dates and time zones are translated per language",
);
const factsCompareCss = await readText("src/styles/facts-compare.css");
assert(
  (await readText("index.html")).includes('id="readingPanel"')
    && (await readText("color-polish.css")).includes("reading.css") && (await readText("src/styles/index.css")).includes("reading.css")
    && (await readText("src/reading/sources.js")).includes("origin=*")
    && (await readText("src/reading/controller.js")).includes("openSelection(") && (await readText("src/reading/controller.js")).includes("lookupWiktionary(")
    && !(await readText("src/reading/sources.js")).includes("api_key")
    && (await readText("src/reading/controller.js")).includes("openSections = new Set([0])")
    && (await readText("src/styles/reading.css")).includes(".reading-section-toggle") && (await readText("src/styles/reading.css")).includes(".reading-aside"),
  "reading mode: Wikipedia texts in collapsible sections (first open), word cards and sentence structure in a side column on wide screens, keyless",
);
assert(
  (await readText("src/facts/compare-view.js")).includes("facts-compare-swap") && (await readText("src/facts/compare-view.js")).includes("createTravel(")
    && (await readText("src/facts/compare-view.js")).includes("createWords(") && (await readText("src/facts/controller.js")).includes("QUIZ_STORAGE_KEY") && (await readText("src/facts/controller.js")).includes("COMPARE_STORAGE_KEY") && (await readText("src/facts/controller.js")).includes("BLIND_TARGETS")
    && (await readText("index.html")).includes(`id="factsQuizToggle"`) && (await readText("index.html")).includes(`id="factsCompareToggle"`) && (await readText("index.html")).includes(`id="factsBlindToggle"`)
    && (await readText("src/facts/controller.js")).includes("onSwap:") && (await readText("src/facts/controller.js")).includes("factsPicks.push({ list, id })")
    && factsCompareCss.includes(".facts-compare-metric") && factsCompareCss.includes(".facts-compare-square")
    && factsCompareCss.includes(".facts-compare-board") && !/border-radius: (?!0)[^;]+;/.test(factsCompareCss)
    && !/var\(--flag-url[^)]*\)[^;]*cover/.test(factsCompareCss) && !factsCompareCss.includes("blur(22px)"),
  "facts comparison: picks across lists, swap, mirrored metric rows, area squares to scale, distance & time board, names in three languages, square corners, no blurred flag wash",
);
const factsQuizJs = await readText("src/facts/country-quiz.js");
const factsQuizCss = await readText("src/styles/facts-quiz.css");
assert(
  factsQuizJs.includes("QUIZ_ROUND_LENGTH = 5") && factsQuizJs.includes("OPTION_COUNT = 3")
    && factsQuizJs.includes("function useTip(") && factsQuizJs.includes("function distinct(")
    && (await readText("src/facts/controller.js")).includes("countryQuiz.show(")
    && (await readText("color-polish.css")).includes("facts-quiz.css") && (await readText("src/styles/index.css")).includes("facts-quiz.css")
    && factsQuizCss.includes(".fq-option.is-answer") && factsQuizCss.includes("fxEmojiFloat")
    && factsQuizCss.includes("prefers-reduced-motion") && !/border-radius: (?!0)[^;]+;/.test(factsQuizCss),
  "facts quiz: rounds of 5, one fact plus a tip fact, 3 answers that do not also fit the clue, game-style effects, square corners, reduced motion",
);

const factsPickerCss = await readText("src/styles/facts-picker.css");
assert(
  (await readText("color-polish.css")).includes("facts-picker.css") && (await readText("src/styles/index.css")).includes("facts-picker.css")
    && (await readText("src/facts/controller.js")).includes('"--flag-url"') && factsPickerCss.includes("var(--flag-url")
    && factsPickerCss.includes("@keyframes factsPickIn"),
  "facts picker: flags fade into the buttons, the chosen one fills with its flag wash, loaded in both chains",
);
assert(
  !Object.values(JSON.parse(await readText("locales.json"))).some((bundle) => bundle.messages.categories.newGame === "START"),
  "the settings panel button must say it starts a new game, not just START",
);

const factsControllerJs = await readText("src/facts/controller.js");
assert(
  (await readText("color-polish.css")).includes("facts-compare.css") && (await readText("src/styles/index.css")).includes("facts-compare.css")
    && factsControllerJs.includes("toggleFactsPick") && factsControllerJs.includes("factsPicks.shift()")
    && (await readText("src/facts/compare-view.js")).includes("renderComparison")
    && factsCompareCss.includes(".facts-compare-metric-value") && factsCompareCss.includes("--pick-b-rgb"),
  "facts: pick one or two entries; two are compared side by side (third replaces the older pick)",
);
assert(
  !/state-picker-btn-flag:not\(#_\) \{[^}]*object-fit: cover/.test(factsPickerCss) && /\.facts-compare-flag \{[^}]*object-fit: contain/.test(factsCompareCss),
  "flags must always be shown whole (contain), never cropped",
);
for (const tab of ["germany", "europe", "asia", "africa", "americas", "world"]) {
  assert(
    html.includes(`data-facts-tab="${tab}"`) && ["de", "en", "hr"].every((lang) => typeof localesJson[lang].facts?.tabs?.[tab] === "string"),
    `facts mode switch must include localized ${tab} tab`,
  );
}
assert(
  factsControllerJs.includes("asia-facts.json")
    && factsControllerJs.includes("africa-facts.json")
    && factsControllerJs.includes("americas-facts.json")
    && factsControllerJs.includes("allWorldCountries"),
  "facts controller must load continent datasets and supply all countries to the Welt quiz",
);
assert(
  factsControllerJs.includes("state-picker-search")
    && factsControllerJs.includes("facts.compare.hintWorld")
    && factsPickerCss.includes(".state-picker-search")
    && factsPickerCss.includes(".state-picker-btn[hidden]")
    && factsPickerCss.includes("-webkit-search-cancel-button")
    && (await readText("src/facts/view-renderer.js")).includes('t("facts.fields.internetTld")')
    && (await readText("src/facts/view-renderer.js")).includes("FIELD_SPECS")
    && ["de", "en", "hr"].every((lang) => (
      typeof localesJson[lang].facts?.picker?.searchPlaceholder === "string"
        && typeof localesJson[lang].facts?.compare?.hintWorld === "string"
        && typeof localesJson[lang].facts?.compare?.hintWorldCompare === "string"
    )),
  "facts picker must include localized search filter for large lists and rest-of-world hints",
);

const installGuideCss = await readText("src/styles/install-guide.css");
const installGuideJs = await readText("src/ui/install-guide.js");
assert(
  installGuideJs.includes("title-guide-browser-path") && installGuideCss.includes("body.layout-phone-portrait #heroStage .title-guide-browser-name"),
  "phone install guides must keep the menu path visible and move the browser name out of the narrow column",
);
assert(installGuideCss.includes("-webkit-line-clamp: 3") && installGuideCss.includes("hyphens: manual"), "phone install guides need three lines and soft-hyphen breaks");

assert(!appSource.includes("LANGUAGE_FLAGS"), "src/bootstrap/init-app.js must not use native flag emoji constants");
assert(
  !/\.textContent\s*=\s*LANGUAGE_FLAG/.test(appSource),
  "src/bootstrap/init-app.js must not assign language flags via textContent",
);
assert(appSource.includes("setLanguageFlagIcon("), "src/bootstrap/init-app.js must render language flags through setLanguageFlagIcon");
assert(appSource.includes("LANGUAGE_FLAG_SOURCES"), "src/bootstrap/init-app.js must define real language flag sources");
assert(appSource.includes("flagEl.src = flagSource"), "src/bootstrap/init-app.js must apply the real flag source");

const entryPath = stripUrlVersion(scriptMatch[1]);
assert(await fileExists(entryPath), `Entry module does not exist: ${entryPath}`);

const visited = new Set();

async function walkModule(relativePath) {
  if (visited.has(relativePath)) {
    return;
  }
  visited.add(relativePath);
  const source = await readText(relativePath);
  const importMatches = [
    ...source.matchAll(/from \"([^\"]+)\"/g),
    ...source.matchAll(/import \"([^\"]+)\"/g),
  ];
  for (const [, specifier] of importMatches) {
    if (!specifier.startsWith(".")) {
      continue;
    }
    const cleanSpecifier = stripUrlVersion(specifier);
    const resolved = path
      .relative(repoRoot, path.resolve(path.dirname(path.join(repoRoot, relativePath)), cleanSpecifier))
      .replace(/\\/g, "/");
    assert(await fileExists(resolved), `Missing imported module ${resolved} from ${relativePath}`);
    await walkModule(resolved);
  }
}

await walkModule(entryPath);

console.log("smoke passed");
