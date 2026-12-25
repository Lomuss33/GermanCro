// Everything the learner has gathered, in one sheet: what to repeat today, the
// last two weeks, badges, topics, places and saved words. It rises from the
// bottom on a phone and lies in the middle of a wide screen.
import { speakerIcon } from "../game/round-review.js";
import { createStar, markStar } from "./star-button.js";
import { prefersReducedEffects } from "./effects-preference.js";

const TABS = ["overview", "topics", "words"];
const CHART_DAYS = 14;

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined && text !== null) element.textContent = text;
  return element;
}

function key(className, text, onClick) {
  const button = node("button", className, text);
  button.type = "button";
  button.addEventListener("click", onClick);
  return button;
}

export function createProgressSheet({ translate, getLocaleTag, getModel, onReview, onTopic, onPlaces, onPractiseSaved, onUnsave, onSpeak, onToggle = () => {} }) {
  const t = (name, params) => translate(`messages.progress.${name}`, params);
  let dialog = null;
  let body = null;
  let tabBar = null;
  let tab = TABS[0];
  let opener = null;

  function build() {
    dialog = node("dialog", "progress-sheet");
    dialog.id = "progressSheet";
    dialog.setAttribute("aria-labelledby", "progressSheetTitle");
    const head = node("header", "progress-head");
    const title = node("h2", "progress-title");
    title.id = "progressSheetTitle";
    const closeBtn = key("progress-close", "×", close);
    head.append(node("span", "progress-grip"), title, closeBtn);
    tabBar = node("div", "progress-tabs");
    tabBar.setAttribute("role", "tablist");
    TABS.forEach((name) => {
      const button = key("progress-tab", "", () => show(name));
      button.id = `progressTab-${name}`;
      button.dataset.tab = name;
      button.setAttribute("role", "tab");
      button.setAttribute("aria-controls", "progressBody");
      tabBar.append(button);
    });
    tabBar.addEventListener("keydown", (event) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      show(TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length]);
      tabBar.querySelector('[aria-selected="true"]').focus();
    });
    body = node("div", "progress-body");
    body.id = "progressBody";
    body.setAttribute("role", "tabpanel");
    dialog.append(head, tabBar, body);
    dialog.addEventListener("cancel", (event) => { event.preventDefault(); close(); });
    dialog.addEventListener("click", (event) => { if (event.target === dialog) close(); });
    dialog.addEventListener("close", () => {
      onToggle();
      opener?.focus({ preventScroll: true });
    });
    pullToClose(head);
    document.body.append(dialog);
  }

  // Pulling the head down puts the sheet away, as in any phone app.
  function pullToClose(head) {
    let startY = null;
    const moved = (event) => Math.max(0, event.clientY - startY);
    head.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "mouse" || event.target.closest("button")) return;
      startY = event.clientY;
      head.setPointerCapture(event.pointerId);
    });
    head.addEventListener("pointermove", (event) => {
      if (startY !== null) dialog.style.translate = `0 ${moved(event)}px`;
    });
    const end = (event) => {
      if (startY === null) return;
      const isFar = event.type === "pointerup" && moved(event) > 90;
      startY = null;
      if (isFar) { close(); return; }
      const from = dialog.style.translate;
      dialog.style.translate = "";
      if (!prefersReducedEffects()) dialog.animate([{ translate: from }, { translate: "0 0" }], { duration: 180, easing: "ease-out" });
    };
    head.addEventListener("pointerup", end);
    head.addEventListener("pointercancel", end);
  }

  function open(name = TABS[0]) {
    if (!dialog) build();
    if (dialog.open) return;
    opener = document.activeElement;
    dialog.style.translate = "";
    tab = name;
    dialog.showModal();
    onToggle();
    render();
    dialog.querySelector('[aria-selected="true"]').focus({ preventScroll: true });
  }

  function close() {
    if (!dialog?.open || dialog.classList.contains("is-closing")) return;
    if (prefersReducedEffects()) { dialog.close(); return; }
    dialog.classList.add("is-closing");
    const finish = () => {
      dialog.classList.remove("is-closing");
      dialog.close();
    };
    const from = dialog.style.translate || "0 0";
    dialog.animate([{ translate: from, opacity: 1 }, { translate: "0 100%", opacity: 1 }], { duration: 220, easing: "cubic-bezier(.4, 0, 1, 1)", fill: "none" })
      .finished.then(finish, finish);
  }

  // Everything that starts a round leaves the sheet first.
  const leaveTo = (action) => (...args) => {
    opener = null;
    dialog.close();
    action(...args);
  };

  function show(name) {
    tab = name;
    render();
    body.scrollTop = 0;
  }

  function render() {
    const model = getModel();
    dialog.lang = getLocaleTag();
    dialog.querySelector(".progress-title").textContent = t("title");
    dialog.querySelector(".progress-close").setAttribute("aria-label", t("close"));
    tabBar.querySelectorAll("[data-tab]").forEach((button) => {
      const isOpen = button.dataset.tab === tab;
      button.textContent = t(`tabs.${button.dataset.tab}`);
      button.setAttribute("aria-selected", String(isOpen));
      button.tabIndex = isOpen ? 0 : -1;
    });
    body.setAttribute("aria-labelledby", `progressTab-${tab}`);
    body.replaceChildren(...({ overview: overviewOf, topics: topicsOf, words: wordsOf }[tab](model)));
  }

  const heading = (text) => node("h3", "progress-heading", text);

  // ── Overview ─────────────────────────────────────────────────────────
  function overviewOf(model) {
    const figures = node("dl", "progress-figures");
    [["sure", model.words.sure], ["seen", model.words.seen], ["row", model.daily.row]].forEach(([name, value]) => {
      const figure = node("div", "progress-figure");
      figure.append(node("dt", null, t(name)), node("dd", null, new Intl.NumberFormat(getLocaleTag()).format(value)));
      figures.append(figure);
    });
    const review = key("progress-go", model.words.due ? t("review", { count: model.words.due }) : t("newRound"), leaveTo(onReview));
    return [figures, review, heading(t("chart")), chartOf(model.daily), heading(t("badges")), badgesOf(model.badges)];
  }

  function chartOf({ days, goal }) {
    const chart = node("div", "progress-chart");
    const locale = getLocaleTag();
    const top = Math.max(goal * 1.25, ...days.map((day) => day.count));
    const longDate = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" });
    const letter = new Intl.DateTimeFormat(locale, { weekday: "narrow" });
    const readout = node("p", "progress-readout");
    const plot = node("div", "progress-plot");
    const goalLine = node("span", "progress-goal");
    goalLine.style.setProperty("--at", (goal / top).toFixed(4));
    goalLine.append(node("span", null, t("goal", { count: goal })));
    const pick = (index) => {
      readout.replaceChildren(node("strong", null, String(days[index].count)), ` · ${longDate.format(days[index].date)}`);
      plot.querySelectorAll(".progress-bar").forEach((bar, place) => bar.classList.toggle("is-picked", place === index));
    };
    plot.append(goalLine, ...days.map((day, index) => {
      const bar = key("progress-bar", null, () => pick(index));
      bar.style.setProperty("--share", (day.count / top).toFixed(4));
      bar.setAttribute("aria-label", `${longDate.format(day.date)}: ${day.count}`);
      bar.classList.toggle("is-today", index === CHART_DAYS - 1);
      bar.append(node("span", "progress-bar-fill"), node("span", "progress-bar-day", letter.format(day.date).toUpperCase()));
      bar.addEventListener("pointerenter", () => pick(index));
      bar.addEventListener("focus", () => pick(index));
      return bar;
    }));
    chart.append(readout, plot);
    pick(days.length - 1);
    return chart;
  }

  function badgesOf(badges) {
    const list = node("ul", "progress-badges");
    list.append(...badges.map((badge) => {
      const item = node("li", `progress-badge ${badge.isWon ? "is-won" : ""}`);
      const icon = node("span", "progress-badge-icon", badge.icon);
      icon.setAttribute("aria-hidden", "true");
      item.append(icon, node("span", "progress-badge-name", badge.name),
        node("span", "progress-badge-count", badge.isWon ? "✓" : `${badge.have}/${badge.need}`));
      return item;
    }));
    return list;
  }

  // ── Topics and places ────────────────────────────────────────────────
  function meterRow({ icon, name, have, total, onClick, label }) {
    const row = key("progress-row", null, onClick);
    row.setAttribute("aria-label", label);
    row.style.setProperty("--share", (total ? have / total : 0).toFixed(4));
    const picture = node("span", "progress-row-icon", icon);
    picture.setAttribute("aria-hidden", "true");
    row.append(picture, node("span", "progress-row-name", name), node("span", "progress-row-count", `${have}/${total}`), node("span", "progress-row-bar"));
    return row;
  }

  function topicsOf(model) {
    const topics = node("div", "progress-rows");
    topics.append(...model.topics.map((topic) => meterRow({
      ...topic, have: topic.seen, onClick: leaveTo(() => onTopic(topic.id)),
      label: `${t("startTopic", { topic: topic.name })} ${topic.seen}/${topic.total}`,
    })));
    const places = node("div", "progress-rows");
    places.append(...model.places.map((place) => meterRow({
      ...place, onClick: leaveTo(() => onPlaces(place.id)), label: `${place.name}: ${place.have}/${place.total}`,
    })));
    return [heading(t("topics")), topics, ...(model.places.length ? [heading(t("places")), places] : [])];
  }

  // ── Saved words ──────────────────────────────────────────────────────
  function wordsOf(model) {
    if (!model.saved.length) {
      const empty = node("div", "progress-empty");
      const star = node("span", "progress-empty-star", "☆");
      star.setAttribute("aria-hidden", "true");
      empty.append(star, node("p", null, translate("messages.saved.empty")));
      return [empty];
    }
    const list = node("ul", "round-review-list progress-words");
    list.append(...model.saved.map(({ card, word, meanings }) => {
      const item = node("li", "round-review-item");
      const text = node("span", "round-review-text");
      const main = node("strong", null, word);
      main.lang = model.language;
      const meaning = node("span");
      meanings.forEach(({ language, text: value }, index) => {
        const part = node("span", null, value);
        part.lang = language;
        meaning.append(index ? " · " : "", part);
      });
      text.append(main, meaning);
      item.append(text);
      if (model.canSpeak) {
        const listen = key("listen-btn", null, () => onSpeak(word));
        listen.setAttribute("aria-label", translate("messages.actions.listenTo", { word }));
        listen.append(speakerIcon());
        item.append(listen);
      }
      const star = createStar();
      markStar(star, true, `${translate("messages.saved.remove")}: ${word}`);
      star.addEventListener("click", () => {
        const place = [...list.children].indexOf(item);
        onUnsave(card);
        render();
        // The keyboard goes on with the word that moved up.
        const rows = body.querySelectorAll(".progress-words > li");
        (rows[Math.min(place, rows.length - 1)]?.querySelector(".star-btn") || tabBar.querySelector('[aria-selected="true"]')).focus({ preventScroll: true });
      });
      item.append(star);
      return item;
    }));
    return [key("progress-go", t("practiseSaved"), leaveTo(onPractiseSaved)), list];
  }

  return { open, close, isOpen: () => Boolean(dialog?.open), refresh: () => { if (dialog?.open) render(); } };
}
