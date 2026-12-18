import { createGrammarSliderTable } from "./table.js";
import { GERMAN_REFERENCE_INTRO, getGermanReferenceCards } from "./german-reference.js";

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function renderGrammarReference(root, baseCards, language) {
  const controllers = [];
  const german = language === "de";
  const cards = german ? getGermanReferenceCards(baseCards) : baseCards;
  const sections = [];
  const introCopy = {
    de: GERMAN_REFERENCE_INTRO,
    en: {
      title: "English grammar for everyday use",
      description: "Clear rules, examples, and practice for your English learning goals.",
      cardAction: "Rules & examples",
    },
    hr: {
      title: "Hrvatska gramatika za svakodnevnu uporabu",
      description: "Jasna pravila, primjeri i vježbe za sigurniju uporabu hrvatskog jezika.",
      cardAction: "Pravila i primjeri",
    },
  }[language] || {
    title: "Grammar for everyday use",
    description: "Clear rules, examples, and practice for your learning goals.",
    cardAction: "Rules & examples",
  };
  let filterBar;
  let resultStatus;
  let topics;
  root.classList.add("grammar-grid--reference");
  const intro = element("header", "grammar-reference-intro");
  if (german) {
    intro.append(element("h2", "grammar-reference-title", introCopy.title));
    intro.append(element("p", "grammar-reference-description", introCopy.description));
    filterBar = element("div", "grammar-reference-filters");
    filterBar.dataset.onboardingTarget = "grammar-filters";
    filterBar.setAttribute("role", "group");
    filterBar.setAttribute("aria-label", "Lernschwerpunkt auswählen");
    for (const [band, label] of [["all", "Alle Stufen"], ["A", "A1–A2"], ["B", "B1–B2"], ["C", "C1–C2"]]) {
      const button = element("button", "grammar-reference-filter", label);
      button.type = "button";
      button.dataset.band = band;
      button.setAttribute("aria-pressed", "false");
      button.addEventListener("click", () => {
        const wasSelected = button.getAttribute("aria-pressed") === "true";
        filterBar.querySelectorAll("button").forEach(other => {
          other.setAttribute("aria-pressed", String(!wasSelected && other === button));
        });
        sections.forEach(section => {
          section.hidden = wasSelected || (band !== "all" && section.dataset.band !== band);
          if (section.hidden) section.open = false;
        });
        if (wasSelected) {
          resultStatus.textContent = "W\u00e4hle eine Stufe aus";
          return;
        }
        const visible = sections.filter(section => !section.hidden);
        resultStatus.textContent = `${visible.length} Themen · ${label}`;
        // A direct entry into a level opens its first lesson, without moving focus.
        if (band !== "all" && visible[0]?.tagName === "DETAILS") visible[0].open = true;
      });
      filterBar.append(button);
    }
    resultStatus = element("p", "grammar-reference-status", "Wähle eine Stufe aus");
    resultStatus.setAttribute("role", "status");
    // Keep filter-result announcements for screen readers without repeating the UI.
    intro.append(filterBar, resultStatus);
  } else {
    const heading = element("h2", "grammar-reference-heading");
    const toggle = element("button", "grammar-reference-filter grammar-reference-toggle");
    const description = element("span", "grammar-reference-toggle-description", introCopy.description);
    description.id = "grammarReferenceDescription";
    toggle.append(element("span", "grammar-reference-toggle-title", introCopy.title), description);
    toggle.type = "button";
    toggle.setAttribute("aria-label", introCopy.title);
    toggle.setAttribute("aria-describedby", description.id);
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-controls", "grammarReferenceTopics");
    topics = element("div", "grammar-reference-topics");
    topics.dataset.onboardingTarget = "grammar-topics";
    topics.id = "grammarReferenceTopics";
    toggle.addEventListener("click", () => {
      topics.hidden = !topics.hidden;
      toggle.setAttribute("aria-expanded", String(!topics.hidden));
    });
    heading.append(toggle);
    intro.append(heading);
  }
  root.append(intro);
  if (topics) root.append(topics);

  cards.forEach((card, index) => {
    const collapsible = Boolean(card.collapsed || !german);
    const section = element(collapsible ? "details" : "section", "grammar-card");
    section.classList.add("grammar-lesson");
    section.dataset.band = card.band || "";
    if (german) section.hidden = true;
    sections.push(section);
    if (german) section.style.setProperty("--reference-accent", ["#7dd3fc", "#ff8ad8", "#bca2ff", "#84ead0", "#e8ff47", "#ffbd85"][index % 6]);
    if (collapsible) section.classList.add("grammar-lesson--expandable");
    const heading = collapsible ? element("summary", "grammar-lesson-summary") : element("header", "grammar-lesson-heading");
    if (card.level) heading.append(element("p", "grammar-lesson-level", `${String(index + 1).padStart(2, "0")} / ${card.level}`));
    heading.append(element("h3", "grammar-card-title", card.title));
    if (collapsible) heading.append(element("span", "grammar-lesson-action", german ? "Regel & Beispiele" : introCopy.cardAction));
    section.append(heading);
    const body = element("div", "grammar-lesson-body");
    if (card.description) body.append(element("p", "grammar-lesson-description", card.description));

    if (card.examples?.length) {
      const examples = element("div", "grammar-lesson-examples");
      card.examples.forEach(([label, sentence]) => {
        const example = element("div", "grammar-lesson-example");
        example.append(element("span", "grammar-lesson-example-label", label), element("p", "", sentence));
        examples.append(example);
      });
      body.append(examples);
    }
    const mount = element("div", "grammar-slider-mount");
    body.append(mount);
    if (card.tip) {
      const note = element("aside", "grammar-lesson-tip");
      note.append(element("strong", "", "Merke"), element("p", "", card.tip));
      body.append(note);
    }
    if (card.practice) {
      const practice = element("details", "grammar-lesson-practice");
      const summary = element("summary", "", `Probier’s aus: ${card.practice[0]}`);
      practice.append(summary, element("p", "grammar-lesson-answer", card.practice[1]));
      body.append(practice);
    }
    if (card.source) {
      const source = element("a", "grammar-lesson-source", `Weiterlesen: ${card.source[0]} ↗`);
      source.href = card.source[1];
      source.target = "_blank";
      source.rel = "noopener noreferrer";
      body.append(source);
    }
    section.append(body);
    (topics || root).append(section);

    let initialized = false;
    const initialize = () => {
      if (initialized || !section.isConnected || (collapsible && !section.open)) return;
      initialized = true;
      if (card.interaction?.mode === "fixed_first_slider") {
        section.classList.add("grammar-card--interactive");
        const controller = createGrammarSliderTable({ root: mount, card });
        if (controller) controllers.push(controller);
      } else {
        const wrap = element("div", "grammar-table-wrap");
        const table = element("table", "grammar-table");
        const head = document.createElement("thead");
        const header = document.createElement("tr");
        card.columns.forEach(text => { const cell = element("th", "", text); cell.scope = "col"; header.append(cell); });
        head.append(header);
        const tbody = document.createElement("tbody");
        card.rows.forEach(row => {
          const tr = document.createElement("tr");
          row.forEach((text, i) => { const cell = element(i ? "td" : "th", "", text); if (!i) cell.scope = "row"; tr.append(cell); });
          tbody.append(tr);
        });
        table.append(head, tbody); wrap.append(table); mount.append(wrap);
      }
    };
    if (collapsible) section.addEventListener("toggle", initialize);
    else initialize();
  });
  return controllers;
}
