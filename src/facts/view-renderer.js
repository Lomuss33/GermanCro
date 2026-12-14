import { COUNTRY_NOTABLE_PEOPLE } from "./notable-people.js";
import { summarizeTimeZone } from "./time-zone.js";
import { factFieldSearchQuery, factListSearchQuery } from "./search-query.js";
import { createNumericalInsights, factsInsightCopy, getPlaceContext, parseFactNumber } from "./insights.js";
import {
  FACTS_IMAGE_ROOT,
  FACTS_STATE_IMAGE_OVERRIDES,
  TOURISM_LINKS,
  OFFICIAL_LINKS,
  EUROPE_FLAG_IMAGE,
  STATE_NOTABLE_PEOPLE,
} from "./config.js";
import { factsContentEl } from "../ui/dom.js";
import { isNonEmptyFactValue } from "./localization.js";

export function getStateFlagPath(stateId) {
  return isNonEmptyFactValue(stateId) ? `${FACTS_IMAGE_ROOT}/states/${stateId}.webp` : "";
}

export function getFactsImagePath(type, stateId) {
  if (type === "country") {
    return "https://flagcdn.com/de.svg";
  }

  if (type === "state" && isNonEmptyFactValue(stateId)) {
    if (FACTS_STATE_IMAGE_OVERRIDES[stateId]) {
      return FACTS_STATE_IMAGE_OVERRIDES[stateId];
    }

    return `${FACTS_IMAGE_ROOT}/states/${stateId}.webp`;
  }

  return "";
}

export function createFactsViewRenderer({ t, getLocale, translator, getGermanyAreaKm2 }) {
  let countryTitleObserver = null;
  let lastFactsPaletteHue = -1;

  const {
    getLocalizedCountryNameById,
    translateFactScalar,
    translateFactList,
    translateFactQuantity,
    translateFactDate,
    translateFactYear,
    translateFactTimeZone,
    getEuropeanStateForm,
    getWorldStateForm,
    buildGermanyOverview,
    buildEuropeOverview,
    buildWorldOverview,
    buildStateOverview,
    buildCountryOverview,
  } = translator;

  function getRandomFactsPalette(colorCount = 3) {
    let hue = Math.floor(Math.random() * 360);
    if (lastFactsPaletteHue >= 0 && Math.abs(hue - lastFactsPaletteHue) < 42) {
      hue = (hue + 137) % 360;
    }
    lastFactsPaletteHue = hue;
    return Array.from({ length: colorCount }, (_, index) =>
      `hsl(${(hue + index * 137) % 360} ${96 - (index % 3) * 2}% ${62 + (index % 2) * 3}%)`
    );
  }

  function normalizeFactsField(field) {
    if (Array.isArray(field)) {
      return {
        label: field[0],
        value: field[1],
        featured: false,
      };
    }

    if (field && typeof field === "object") {
      return {
        label: field.label,
        value: field.value,
        featured: Boolean(field.featured),
      };
    }

    return null;
  }

  function selectAvailableFactsFields(fields) {
    const seenLabels = new Set();
    return fields.filter((field) => {
      const normalized = normalizeFactsField(field);
      if (!normalized || normalized.featured || !isNonEmptyFactValue(normalized.value) || seenLabels.has(normalized.label)) {
        return false;
      }
      seenLabels.add(normalized.label);
      return true;
    });
  }

  function createFactsField(field, contextName = "") {
    const normalized = normalizeFactsField(field);
    if (!normalized) {
      return null;
    }

    const { label, value, featured } = normalized;
    if (!isNonEmptyFactValue(value)) {
      return null;
    }

    const unavailable = Array.isArray(field) && field[3] === true;
    const card = document.createElement(featured || unavailable ? "div" : "a");
    card.className = "facts-card";
    if (!featured && String(value).length > 38) {
      card.classList.add("facts-card--dense");
    }
    if (!featured && String(value).length > 64) {
      card.classList.add("facts-card--very-dense");
    }
    if (unavailable) {
      card.classList.add("facts-card--unavailable");
    }
    if (featured) {
      card.classList.add("featured");
    } else if (!unavailable) {
      const locale = getLocale();
      const comparisonPlace = label === factsInsightCopy(locale).size
        ? { de: "Deutschland", en: "Germany", hr: "Njemačka" }[locale] || "Deutschland"
        : "";
      const searchTerm = factFieldSearchQuery(contextName, label, comparisonPlace);
      card.classList.add("facts-card-link");
      card.href = `https://www.google.com/search?q=${encodeURIComponent(searchTerm)}`;
      card.target = "_blank";
      card.rel = "noopener noreferrer";
      card.title = t("facts.values.googleCardSearchAria", { search: searchTerm });
      card.setAttribute("aria-label", t("facts.values.googleCardSearchAria", { search: searchTerm }));
    }

    const cardLabel = document.createElement("div");
    cardLabel.className = "facts-card-label";
    cardLabel.textContent = label;

    const cardValue = document.createElement("div");
    cardValue.className = "facts-card-value";
    cardValue.textContent = String(value);

    card.appendChild(cardLabel);
    card.appendChild(cardValue);
    return card;
  }

  function splitFactsOverviewSentences(value) {
    const protectedOrdinals = String(value || "")
      .trim()
      .replace(/\b(\d{1,2})\.(?=\s+\p{L})/gu, "$1\u0000");

    return protectedOrdinals
      .split(/(?<=[.!?])\s+(?=[\p{Lu}\p{N}])/u)
      .map((sentence) => sentence.replace(/\u0000/g, ".").trim())
      .filter(Boolean);
  }

  function createFactsList(label, items, variant = "", contextName = "") {
    if (!Array.isArray(items) || !items.length) {
      return null;
    }

    const section = document.createElement("section");
    section.className = "facts-list-section";
    if (variant) {
      section.classList.add(`facts-${variant}`);
    }

    const title = document.createElement("div");
    title.className = "facts-list-title";
    title.textContent = label;

    const list = document.createElement("div");
    list.className = "facts-chip-list";

    items
      .filter((item) => isNonEmptyFactValue(item))
      .forEach((item) => {
        const itemText = String(item);
        const searchTerm = factListSearchQuery(contextName, label, itemText);
        const chip = document.createElement("a");
        chip.className = "facts-chip facts-chip-link";
        chip.href = `https://www.google.com/search?q=${encodeURIComponent(searchTerm)}`;
        chip.target = "_blank";
        chip.rel = "noopener noreferrer";
        const chipLabel = document.createElement("span");
        chipLabel.className = "facts-chip-label";
        chipLabel.textContent = itemText;
        chip.appendChild(chipLabel);
        chip.title = t("facts.values.googleSearchAria", { item: searchTerm });
        chip.setAttribute("aria-label", t("facts.values.googleSearchAria", { item: searchTerm }));
        list.appendChild(chip);
      });

    if (!list.children.length) {
      return null;
    }
    list.dataset.count = String(list.children.length);

    section.appendChild(title);
    section.appendChild(list);
    return section;
  }

  function getNotablePeopleLists(notablePeople = {}) {
    return [
      [t("facts.lists.science"), notablePeople.science, "people-science"],
      [t("facts.lists.engineering"), notablePeople.engineering, "people-engineering"],
      [t("facts.lists.art"), notablePeople.art, "people-art"],
      [t("facts.lists.politics"), notablePeople.politics, "people-politics"],
    ];
  }

  function getStatePeopleLists(stateId) {
    return getNotablePeopleLists(STATE_NOTABLE_PEOPLE[stateId]);
  }

  function getCountryPeopleLists(countryId) {
    return getNotablePeopleLists(COUNTRY_NOTABLE_PEOPLE[countryId]);
  }

  function createNotablePeopleSection(groups, contextName) {
    const peopleGroups = groups
      .map(([label, values, variant]) => ({ label, variant, values: Array.isArray(values) ? values.filter(isNonEmptyFactValue) : [] }))
      .filter(({ values }) => values.length);

    if (!peopleGroups.length) {
      return null;
    }

    const section = document.createElement("section");
    section.className = "facts-notable-people";

    const title = document.createElement("div");
    title.className = "facts-notable-people-title";
    title.textContent = t("facts.lists.notablePeople");
    section.appendChild(title);

    const groupsEl = document.createElement("div");
    groupsEl.className = "facts-notable-people-groups";
    peopleGroups.forEach(({ label, variant, values }) => {
      const group = createFactsList(label, values, variant, contextName);
      if (group) {
        group.classList.add("facts-notable-people-group");
        groupsEl.appendChild(group);
      }
    });

    if (!groupsEl.children.length) {
      return null;
    }

    section.appendChild(groupsEl);
    return section;
  }

  function splitCountryTitle(title) {
    const text = String(title ?? "").trim();
    if (text === "Deutschland") return ["Deutsch", "land"];

    const words = text.split(/\s+/);
    if (words.length > 1) {
      let bestIndex = 1;
      let bestDistance = Infinity;
      for (let index = 1; index < words.length; index += 1) {
        const distance = Math.abs(words.slice(0, index).join(" ").length - text.length / 2);
        if (distance < bestDistance) {
          bestDistance = distance;
          bestIndex = index;
        }
      }
      return [words.slice(0, bestIndex).join(" "), words.slice(bestIndex).join(" ")];
    }

    const letters = Array.from(text);
    const midpoint = Math.ceil(letters.length / 2);
    return [letters.slice(0, midpoint).join(""), letters.slice(midpoint).join("")];
  }

  function renderFactsView(title, subtitle, imageSrc, fields, lists, tourismUrl = "", officialUrl = "", notablePeople = [], place = {}) {
    factsContentEl.innerHTML = "";

    const view = document.createElement("div");
    view.className = "facts-view";
    const factsPalette = getRandomFactsPalette(Math.max(3, lists.length));
    view.style.setProperty("--facts-color-a", factsPalette[0]);
    view.style.setProperty("--facts-color-b", factsPalette[1]);
    view.style.setProperty("--facts-color-c", factsPalette[2]);

    const head = document.createElement("div");
    head.className = "facts-view-head";

    const titleRow = document.createElement("div");
    titleRow.className = "facts-title-row";

    const flagWrap = document.createElement("div");
    flagWrap.className = "facts-flag-wrap";

    const flagEl = document.createElement("img");
    flagEl.className = "facts-flag";
    flagEl.alt = `${title} flag`;
    flagEl.loading = "lazy";
    flagEl.decoding = "async";
    flagEl.addEventListener("error", () => {
      flagWrap.classList.add("is-fallback");
      flagEl.hidden = true;
    });

    if (isNonEmptyFactValue(imageSrc)) {
      flagEl.src = imageSrc;
    } else {
      flagWrap.classList.add("is-fallback");
      flagEl.hidden = true;
    }

    flagWrap.appendChild(flagEl);

    const titleCopy = document.createElement("div");
    titleCopy.className = "facts-title-copy";

    const titleBar = document.createElement("div");
    titleBar.className = "facts-title-bar";

    const nameEl = document.createElement("div");
    nameEl.className = "facts-view-name";
    const [leftTitle, rightTitle] = splitCountryTitle(title);
    const leftTitleEl = document.createElement("span");
    leftTitleEl.className = "facts-view-name-half facts-view-name-half--left";
    leftTitleEl.setAttribute("aria-hidden", "true");
    leftTitleEl.textContent = leftTitle;
    const rightTitleEl = document.createElement("span");
    rightTitleEl.className = "facts-view-name-half facts-view-name-half--right";
    rightTitleEl.setAttribute("aria-hidden", "true");
    rightTitleEl.textContent = rightTitle;
    const accessibleTitleEl = document.createElement("span");
    accessibleTitleEl.className = "visually-hidden";
    accessibleTitleEl.textContent = title;
    nameEl.append(leftTitleEl, flagWrap, rightTitleEl, accessibleTitleEl);
    titleBar.appendChild(nameEl);

    if (isNonEmptyFactValue(tourismUrl) || isNonEmptyFactValue(officialUrl)) {
      const linksEl = document.createElement("div");
      linksEl.className = "facts-title-links";

      if (isNonEmptyFactValue(tourismUrl)) {
        const tourismEl = document.createElement("a");
        tourismEl.className = "facts-title-link facts-title-link--tourism";
        tourismEl.href = tourismUrl;
        tourismEl.target = "_blank";
        tourismEl.rel = "noopener noreferrer";
        tourismEl.textContent = t("facts.links.tourism");
        tourismEl.setAttribute("aria-label", t("facts.values.tourismAria", { name: title }));
        linksEl.appendChild(tourismEl);
      }

      if (isNonEmptyFactValue(officialUrl)) {
        if (isNonEmptyFactValue(tourismUrl)) {
          const websitesLabelEl = document.createElement("span");
          websitesLabelEl.className = "facts-title-link-separator";
          websitesLabelEl.textContent = t("facts.links.websites");
          linksEl.appendChild(websitesLabelEl);
        }

        const officialEl = document.createElement("a");
        officialEl.className = "facts-title-link facts-title-link--official";
        officialEl.href = officialUrl;
        officialEl.target = "_blank";
        officialEl.rel = "noopener noreferrer";
        officialEl.textContent = t("facts.links.official");
        officialEl.setAttribute("aria-label", t("facts.values.officialSiteAria", { name: title }));
        linksEl.appendChild(officialEl);
      }

      titleBar.appendChild(linksEl);
    }

    titleCopy.appendChild(titleBar);

    const featuredFieldData = fields.find((fieldData) => normalizeFactsField(fieldData)?.featured);
    const featuredField = createFactsField(featuredFieldData);
    if (featuredField) {
      featuredField.classList.add("facts-head-overview");

      const overviewValueEl = featuredField.querySelector(".facts-card-value");
      const overviewSentences = splitFactsOverviewSentences(overviewValueEl?.textContent);
      if (overviewValueEl && overviewSentences.length > 1) {
        overviewValueEl.replaceChildren();
        overviewSentences.forEach((sentence) => {
          const sentenceEl = document.createElement("span");
          sentenceEl.className = "facts-overview-sentence";
          sentenceEl.textContent = sentence;
          overviewValueEl.appendChild(sentenceEl);
        });
      }

      titleCopy.appendChild(featuredField);
    }

    if (isNonEmptyFactValue(subtitle)) {
      const subtitleEl = document.createElement("div");
      subtitleEl.className = "facts-view-subtitle";
      subtitleEl.textContent = String(subtitle);
      titleCopy.appendChild(subtitleEl);
    }

    titleRow.appendChild(titleCopy);
    head.appendChild(titleRow);
    view.appendChild(head);

    const locale = getLocale();
    const copy = factsInsightCopy(locale);
    const context = getPlaceContext(place.kind, place.id, locale);
    if (context.length) {
      const strip = document.createElement("div");
      strip.className = "facts-context-strip";
      strip.setAttribute("aria-label", copy.context);
      context.forEach(({ label, url }) => {
        const chip = document.createElement(url ? "a" : "span");
        chip.className = "facts-context-chip";
        chip.textContent = label;
        if (url) {
          chip.href = url;
          chip.target = "_blank";
          chip.rel = "noopener noreferrer";
        }
        strip.appendChild(chip);
      });
      view.appendChild(strip);
    }

    const grid = document.createElement("div");
    grid.className = "facts-grid";
    const orderedFields = selectAvailableFactsFields(fields);
    const addField = (fieldData) => {
      if (normalizeFactsField(fieldData)?.featured) {
        return;
      }
      const field = createFactsField(fieldData, title);
      if (field) grid.appendChild(field);
    };
    orderedFields.forEach(addField);
    if (place.population && place.area) {
      createNumericalInsights(place.population, place.area, getGermanyAreaKm2(), locale)
        .forEach(addField);
    }

    if (grid.children.length) {
      view.appendChild(grid);
    }

    lists.forEach(([label, values, variant], listIndex) => {
      const list = createFactsList(label, values, variant, title);
      if (list) {
        list.style.setProperty("--list-accent", factsPalette[listIndex]);
        view.appendChild(list);
      }
    });

    const peopleSection = createNotablePeopleSection(notablePeople, title);
    if (peopleSection) {
      view.appendChild(peopleSection);
    }

    factsContentEl.appendChild(view);

    countryTitleObserver?.disconnect();
    const titleMeasureContext = document.createElement("canvas").getContext("2d");
    const syncCountryTitleLayout = () => {
      if (!nameEl.isConnected) return;
      const nameStyle = window.getComputedStyle(nameEl);
      if (!titleMeasureContext || !nameEl.clientWidth) return;

      const maxFontSize = Math.min(Number.parseFloat(nameStyle.fontSize) || 24, 24);
      titleMeasureContext.font = `${nameStyle.fontStyle} ${nameStyle.fontWeight} ${maxFontSize}px ${nameStyle.fontFamily}`;
      const letterSpacing = Number.parseFloat(nameStyle.letterSpacing) || 0;
      const titleLength = Array.from(String(title)).length;
      const titleWidth = titleMeasureContext.measureText(String(title)).width + Math.max(0, titleLength - 1) * letterSpacing;
      const leftWidth = titleMeasureContext.measureText(leftTitle).width + Math.max(0, Array.from(leftTitle).length - 1) * letterSpacing;
      const rightWidth = titleMeasureContext.measureText(rightTitle).width + Math.max(0, Array.from(rightTitle).length - 1) * letterSpacing;
      const horizontalPadding = (Number.parseFloat(nameStyle.paddingLeft) || 0) + (Number.parseFloat(nameStyle.paddingRight) || 0);
      const flagWidth = flagWrap.getBoundingClientRect().width;
      const columnGap = Number.parseFloat(nameStyle.columnGap) || 0;
      const sideWidth = (nameEl.clientWidth - horizontalPadding - flagWidth - columnGap * 2) / 2;
      const showFullName = sideWidth >= titleWidth + 8;
      const splitTextWidth = Math.max(leftWidth, rightWidth);
      const splitFontSize = Math.min(maxFontSize, maxFontSize * Math.max(0, sideWidth - 4) / Math.max(1, splitTextWidth));

      nameEl.classList.toggle("is-full-name-sides", showFullName);
      nameEl.style.setProperty("--facts-title-half-size", `${showFullName ? maxFontSize : splitFontSize}px`);
      leftTitleEl.textContent = showFullName ? title : leftTitle;
      rightTitleEl.textContent = showFullName ? title : rightTitle;
    };

    if (typeof ResizeObserver === "function") {
      countryTitleObserver = new ResizeObserver(syncCountryTitleLayout);
      countryTitleObserver.observe(nameEl);
    }
    syncCountryTitleLayout();
    document.fonts?.ready.then(syncCountryTitleLayout);
  }

  function renderCountryFacts(countryData) {
    renderFactsView(
      t("facts.names.germany"),
      "",
      getFactsImagePath("country"),
      [
        [t("facts.fields.capital"), translateFactScalar(countryData.capital)],
        [t("facts.fields.largestCity"), translateFactScalar(countryData.largest_city)],
        [t("facts.fields.anthem"), translateFactScalar(countryData.anthem)],
        [t("facts.fields.founded"), translateFactYear(countryData.founded)],
        [t("facts.fields.stateForm"), translateFactScalar(countryData.state_form)],
        [t("facts.fields.nationalDay"), translateFactDate(countryData.national_day)],
        [t("facts.fields.population"), translateFactQuantity(countryData.population)],
        [t("facts.fields.area"), translateFactQuantity(countryData.area_km2)],
        [t("facts.fields.statesCount"), countryData.states_count],
        [t("facts.fields.currency"), translateFactScalar(countryData.currency)],
        [t("facts.fields.language"), translateFactScalar(countryData.language)],
        [t("facts.fields.timeZone"), translateFactTimeZone(summarizeTimeZone(countryData.time_zone))],
        [t("facts.fields.callingCode"), countryData.calling_code],
        [t("facts.fields.internetTld"), countryData.internet_tld],
        [t("facts.fields.bordersCount"), countryData.bordering_countries_count],
        [t("facts.fields.gdp"), translateFactQuantity(countryData.gdp_nominal)],
        [t("facts.fields.euSince"), countryData.eu_member_since],
        {
          label: t("facts.featured.germanyOverview"),
          value: buildGermanyOverview(countryData),
          featured: true,
        },
      ],
      [
        [t("facts.lists.nature"), translateFactList(countryData.nature)],
        [t("facts.lists.neighbors"), translateFactList(countryData.neighboring_countries), "neighbors"],
        [t("facts.lists.highlights"), translateFactList(countryData.highlights)],
      ],
      TOURISM_LINKS.germany,
      OFFICIAL_LINKS.germany,
      getCountryPeopleLists("germany"),
      { kind: "germany", id: "germany", population: countryData.population, area: countryData.area_km2 }
    );
  }

  function renderEuropeOverview(unionData) {
    renderFactsView(
      t("facts.names.europe"),
      "",
      EUROPE_FLAG_IMAGE,
      [
        [t("facts.fields.institutionSeats"), translateFactScalar(unionData.institution_seats)],
        [t("facts.fields.anthem"), translateFactScalar(unionData.anthem)],
        [t("facts.fields.founded"), translateFactYear(unionData.founded)],
        [t("facts.fields.organizationType"), translateFactScalar(unionData.state_form)],
        [t("facts.fields.europeDay"), translateFactDate(unionData.national_day)],
        [t("facts.fields.population"), translateFactQuantity(unionData.population)],
        [t("facts.fields.area"), translateFactQuantity(unionData.area_km2)],
        [t("facts.fields.euMemberStates"), unionData.states_count],
        [t("facts.fields.currency"), translateFactScalar(unionData.currency)],
        [t("facts.fields.euroAreaMembers"), `${unionData.euro_area_members}/${unionData.states_count}`],
        [t("facts.fields.officialLanguages"), unionData.language],
        [t("facts.fields.timeZone"), translateFactTimeZone(summarizeTimeZone(unionData.time_zone))],
        [t("facts.fields.internetTld"), unionData.internet_tld],
        [t("facts.fields.gdp"), translateFactQuantity(unionData.gdp_nominal)],
        {
          label: t("facts.featured.europeOverview"),
          value: buildEuropeOverview(unionData),
          featured: true,
        },
      ],
      [
        [t("facts.lists.institutions"), translateFactList(unionData.institutions)],
        [t("facts.lists.highlights"), translateFactList(unionData.highlights)],
        [t("facts.lists.nature"), translateFactList(unionData.nature)],
        [t("facts.lists.seas"), translateFactList(unionData.neighboring_countries)],
      ],
      "",
      "",
      getCountryPeopleLists("europe"),
      { kind: "eu" }
    );
  }

  function renderWorldOverview(unionData) {
    renderFactsView(
      t("facts.names.world"),
      "",
      unionData.flag_image || "",
      [
        [t("facts.fields.headquarters"), translateFactScalar(unionData.headquarters)],
        [t("facts.fields.founded"), translateFactYear(unionData.founded)],
        [t("facts.fields.organizationType"), translateFactScalar(unionData.state_form)],
        [t("facts.fields.unDay"), translateFactDate(unionData.national_day)],
        [t("facts.fields.memberStates"), unionData.member_states],
        [t("facts.fields.officialLanguages"), translateFactScalar(unionData.language)],
        [t("facts.fields.secretaryGeneral"), unionData.secretary_general],
        {
          label: t("facts.featured.worldOverview"),
          value: buildWorldOverview(unionData),
          featured: true,
        },
      ],
      [
        [t("facts.lists.institutions"), translateFactList(unionData.institutions)],
        [t("facts.lists.highlights"), translateFactList(unionData.highlights)],
        [t("facts.lists.nature"), translateFactList(unionData.nature)],
        [t("facts.lists.seas"), translateFactList(unionData.neighboring_countries)],
      ],
      "",
      OFFICIAL_LINKS.world,
      getCountryPeopleLists("world"),
      { kind: "world" }
    );
  }

  function renderStateFacts(stateData, parentCountry = {}) {
    renderFactsView(
      stateData.name || "Bundesland",
      "",
      getFactsImagePath("state", stateData.id),
      [
        [t("facts.fields.abbreviation"), stateData.abbreviation],
        [t("facts.fields.stateType"), translateFactScalar(stateData.state_type)],
        [t("facts.fields.region"), translateFactScalar(stateData.region)],
        [t("facts.fields.capital"), translateFactScalar(stateData.capital)],
        [t("facts.fields.largestCity"), translateFactScalar(stateData.largest_city)],
        [t("facts.fields.population"), translateFactQuantity(stateData.population)],
        [t("facts.fields.area"), translateFactQuantity(stateData.area_km2)],
        [t("facts.fields.currency"), translateFactScalar(parentCountry.currency)],
        [t("facts.fields.language"), translateFactScalar(parentCountry.language)],
        [t("facts.fields.timeZone"), translateFactTimeZone(summarizeTimeZone(parentCountry.time_zone))],
        [t("facts.fields.callingCode"), parentCountry.calling_code],
        [t("facts.fields.internetTld"), parentCountry.internet_tld],
        [t("facts.fields.bordersCount"), Array.isArray(stateData.bordering_countries) ? stateData.bordering_countries.length : 0],
        [t("facts.fields.joined"), translateFactYear(stateData.joined_or_founded)],
        [t("facts.fields.parliament"), translateFactScalar(stateData.parliament)],
        {
          label: t("facts.featured.overview"),
          value: buildStateOverview(stateData),
          featured: true,
        },
      ],
      [
        [t("facts.lists.neighborStates"), translateFactList(stateData.neighboring_states), "neighbors"],
        [t("facts.lists.borders"), translateFactList(stateData.bordering_countries), "borders"],
        [t("facts.lists.knownFor"), translateFactList(stateData.known_for)],
        [t("facts.lists.nature"), translateFactList(stateData.nature)],
      ],
      TOURISM_LINKS.states[stateData.id] || "",
      OFFICIAL_LINKS.states[stateData.id] || "",
      getStatePeopleLists(stateData.id),
      { kind: "state", id: stateData.id, population: stateData.population, area: stateData.area_km2 }
    );
  }

  function renderEuropeanCountryFacts(countryData) {
    renderFactsView(
      getLocalizedCountryNameById(countryData.id, countryData.name || "Land"),
      "",
      countryData.flag_image || "",
      [
        [t("facts.fields.capital"), translateFactScalar(countryData.capital)],
        [t("facts.fields.region"), translateFactScalar(countryData.region)],
        [t("facts.fields.stateForm"), getEuropeanStateForm(countryData.id, countryData.state_form)],
        [t("facts.fields.population"), translateFactQuantity(countryData.population)],
        [t("facts.fields.area"), translateFactQuantity(countryData.area_km2)],
        [t("facts.fields.currency"), translateFactScalar(countryData.currency)],
        [t("facts.fields.language"), translateFactScalar(countryData.language)],
        [t("facts.fields.timeZone"), translateFactTimeZone(summarizeTimeZone(countryData.time_zone))],
        [t("facts.fields.callingCode"), countryData.calling_code],
        [t("facts.fields.internetTld"), countryData.internet_tld],
        [countryData.id === "england" ? t("facts.fields.neighboringPartsCount") : t("facts.fields.bordersCount"), Array.isArray(countryData.neighboring_countries) ? countryData.neighboring_countries.length : undefined],
        [t("facts.fields.landlocked"), translateFactScalar(countryData.landlocked)],
        {
          label: t("facts.featured.overview"),
          value: buildCountryOverview(countryData),
          featured: true,
        },
      ],
      [
        [countryData.id === "england" ? t("facts.lists.neighboringParts") : t("facts.lists.neighbors"), translateFactList(countryData.neighboring_countries), "neighbors"],
        [t("facts.lists.languages"), translateFactList(countryData.languages_list)],
        [t("facts.lists.timezones"), countryData.timezones_list],
      ],
      TOURISM_LINKS.countries[countryData.id] || "",
      OFFICIAL_LINKS.countries[countryData.id] || "",
      getCountryPeopleLists(countryData.id),
      { kind: "country", id: countryData.id, population: countryData.population, area: countryData.area_km2 }
    );
  }

  function renderWorldCountryFacts(countryData) {
    renderFactsView(
      getLocalizedCountryNameById(countryData.id, countryData.name || "Land"),
      "",
      countryData.flag_image || "",
      [
        [t("facts.fields.capital"), translateFactScalar(countryData.capital)],
        [t("facts.fields.region"), translateFactScalar(countryData.region)],
        [t("facts.fields.stateForm"), getWorldStateForm(countryData.id, countryData.state_form)],
        [t("facts.fields.population"), translateFactQuantity(countryData.population)],
        [t("facts.fields.area"), translateFactQuantity(countryData.area_km2)],
        [t("facts.fields.currency"), translateFactScalar(countryData.currency)],
        [t("facts.fields.language"), translateFactScalar(countryData.language)],
        [t("facts.fields.timeZone"), translateFactTimeZone(summarizeTimeZone(countryData.time_zone))],
        [t("facts.fields.callingCode"), countryData.calling_code],
        [t("facts.fields.internetTld"), countryData.internet_tld],
        [t("facts.fields.bordersCount"), Array.isArray(countryData.neighboring_countries) ? countryData.neighboring_countries.length : undefined],
        [t("facts.fields.landlocked"), translateFactScalar(countryData.landlocked)],
        {
          label: t("facts.featured.overview"),
          value: buildCountryOverview(countryData),
          featured: true,
        },
      ],
      [
        [t("facts.lists.neighbors"), translateFactList(countryData.neighboring_countries), "neighbors"],
        [t("facts.lists.languages"), translateFactList(countryData.languages_list)],
        [t("facts.lists.timezones"), countryData.timezones_list],
      ],
      TOURISM_LINKS.countries[countryData.id] || "",
      OFFICIAL_LINKS.countries[countryData.id] || "",
      getCountryPeopleLists(countryData.id),
      { kind: "country", id: countryData.id, population: countryData.population, area: countryData.area_km2 }
    );
  }

  // ── Comparison of two picks from the same list ─────────────────────────
  function getComparisonProfile(pickerMode, data, parentCountry = {}) {
    const isState = pickerMode === "germany";
    const name = isState
      ? data.name || ""
      : getLocalizedCountryNameById(data.id, data.name || "");
    const neighbors = isState ? data.neighboring_states : data.neighboring_countries;
    const textFields = isState
      ? [
          ["capital", t("facts.fields.capital"), translateFactScalar(data.capital)],
          ["largestCity", t("facts.fields.largestCity"), translateFactScalar(data.largest_city)],
          ["region", t("facts.fields.region"), translateFactScalar(data.region)],
          ["stateType", t("facts.fields.stateType"), translateFactScalar(data.state_type)],
          ["joined", t("facts.fields.joined"), translateFactYear(data.joined_or_founded)],
        ]
      : [
          ["capital", t("facts.fields.capital"), translateFactScalar(data.capital)],
          ["region", t("facts.fields.region"), translateFactScalar(data.region)],
          ["stateForm", t("facts.fields.stateForm"), pickerMode === "world"
            ? getWorldStateForm(data.id, data.state_form)
            : getEuropeanStateForm(data.id, data.state_form)],
          ["currency", t("facts.fields.currency"), translateFactScalar(data.currency)],
          ["language", t("facts.fields.language"), translateFactScalar(data.language)],
          ["timeZone", t("facts.fields.timeZone"), translateFactTimeZone(summarizeTimeZone(data.time_zone))],
          ["callingCode", t("facts.fields.callingCode"), data.calling_code],
          ["internetTld", t("facts.fields.internetTld"), data.internet_tld],
          ["landlocked", t("facts.fields.landlocked"), translateFactScalar(data.landlocked)],
        ];
    return {
      id: data.id,
      name,
      rawName: data.name || "",
      flag: isState ? getFactsImagePath("state", data.id) : data.flag_image || "",
      population: data.population,
      area: data.area_km2,
      neighbors: Array.isArray(neighbors) ? neighbors.filter(isNonEmptyFactValue) : [],
      textFields,
      capital: translateFactScalar(data.capital),
      context: isState ? [] : getPlaceContext("country", data.id, getLocale()).map(({ label }) => label),
      parentCountry,
    };
  }

  function getComparisonLanguageTag() {
    const locale = getLocale();
    return locale === "hr" ? "hr-HR" : locale === "en" ? "en-GB" : "de-DE";
  }

  function formatComparisonRatio(ratio) {
    return `${new Intl.NumberFormat(getComparisonLanguageTag(), { maximumFractionDigits: ratio < 10 ? 1 : 0 }).format(ratio)}×`;
  }

  function createComparisonSide(profile, side, onRemove) {
    const sideEl = document.createElement("div");
    sideEl.className = `facts-compare-side is-${side}`;

    const tag = document.createElement("span");
    tag.className = "facts-compare-tag";
    tag.textContent = side === "a" ? "1" : "2";
    tag.setAttribute("aria-hidden", "true");

    const stage = document.createElement("div");
    stage.className = "facts-compare-stage";
    if (isNonEmptyFactValue(profile.flag)) {
      const flag = document.createElement("img");
      flag.className = "facts-compare-flag";
      flag.src = profile.flag;
      flag.alt = "";
      flag.decoding = "async";
      stage.appendChild(flag);
    }

    const nameEl = document.createElement("div");
    nameEl.className = "facts-compare-name";
    nameEl.textContent = profile.name;

    sideEl.append(tag, stage, nameEl);

    if (isNonEmptyFactValue(profile.capital)) {
      const capitalEl = document.createElement("div");
      capitalEl.className = "facts-compare-capital";
      capitalEl.textContent = profile.capital;
      sideEl.appendChild(capitalEl);
    }

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "facts-compare-remove";
    removeBtn.textContent = "×";
    removeBtn.setAttribute("aria-label", t("facts.compare.remove", { name: profile.name }));
    removeBtn.title = t("facts.compare.remove", { name: profile.name });
    removeBtn.addEventListener("click", () => onRemove?.(profile.id));
    sideEl.appendChild(removeBtn);
    return sideEl;
  }

  // One headline number: who leads and by how much, a split bar showing
  // each side's share of the total, and both values underneath.
  function createComparisonStat(label, a, b, displayA, displayB) {
    const [valueA, valueB] = [a.value, b.value];
    const ratio = Math.max(valueA, valueB) / Math.max(1e-9, Math.min(valueA, valueB));
    const lead = ratio < 1.02 ? "tie" : valueA > valueB ? "a" : "b";

    const stat = document.createElement("div");
    stat.className = "facts-compare-stat";
    stat.dataset.lead = lead;

    const labelEl = document.createElement("div");
    labelEl.className = "facts-compare-stat-label";
    labelEl.textContent = label;

    const headline = document.createElement("div");
    headline.className = "facts-compare-stat-head";
    const ratioEl = document.createElement("span");
    ratioEl.className = "facts-compare-stat-ratio";
    ratioEl.textContent = lead === "tie" ? "≈" : formatComparisonRatio(ratio);
    const leaderEl = document.createElement("span");
    leaderEl.className = "facts-compare-stat-leader";
    leaderEl.textContent = lead === "tie" ? t("facts.compare.equal") : lead === "a" ? a.name : b.name;
    headline.append(ratioEl, leaderEl);

    const split = document.createElement("div");
    split.className = "facts-compare-split";
    const total = valueA + valueB;
    const share = total > 0 ? valueA / total : 0.5;
    split.style.setProperty("--share-a", String(Math.min(0.985, Math.max(0.015, share))));
    split.setAttribute("aria-hidden", "true");
    split.append(document.createElement("span"), document.createElement("span"));

    const values = document.createElement("div");
    values.className = "facts-compare-stat-values";
    const makeValue = (side, text) => {
      const el = document.createElement("span");
      el.className = `facts-compare-stat-value is-${side}`;
      el.textContent = text;
      return el;
    };
    values.append(makeValue("a", displayA), makeValue("b", displayB));

    stat.append(labelEl, headline, split, values);
    return stat;
  }

  // Both areas to scale: circles that share a baseline, the larger behind.
  function createComparisonSize(a, b, areaA, areaB) {
    const card = document.createElement("figure");
    card.className = "facts-compare-size";

    const title = document.createElement("figcaption");
    title.className = "facts-compare-size-title";
    title.textContent = t("facts.compare.sizeTitle");

    const stageEl = document.createElement("div");
    stageEl.className = "facts-compare-size-stage";
    stageEl.setAttribute("role", "img");
    stageEl.setAttribute("aria-label", `${t("facts.compare.sizeTitle")}: ${a.name} ${translateFactQuantity(a.area)}, ${b.name} ${translateFactQuantity(b.area)}`);
    const max = Math.max(areaA, areaB);
    [["a", areaA], ["b", areaB]]
      .sort((left, right) => right[1] - left[1])
      .forEach(([side, area]) => {
        const disc = document.createElement("span");
        disc.className = `facts-compare-disc is-${side}`;
        disc.style.setProperty("--d", String(Math.max(0.03, Math.sqrt(area / max))));
        stageEl.appendChild(disc);
      });

    const legend = document.createElement("div");
    legend.className = "facts-compare-size-legend";
    [["a", a], ["b", b]].forEach(([side, profile]) => {
      const item = document.createElement("span");
      item.className = `facts-compare-size-key is-${side}`;
      item.textContent = profile.name;
      legend.appendChild(item);
    });

    card.append(title, stageEl, legend);
    return card;
  }

  function createComparisonRow(label, valueA, valueB) {
    const row = document.createElement("div");
    row.className = "facts-compare-row";
    const equal = String(valueA).trim().toLowerCase() === String(valueB).trim().toLowerCase();
    if (equal) {
      row.classList.add("is-equal");
    }

    const labelEl = document.createElement("div");
    labelEl.className = "facts-compare-label";
    labelEl.textContent = label;

    const makeCell = (side, value) => {
      const cell = document.createElement("div");
      cell.className = `facts-compare-cell is-${side}`;
      const valueEl = document.createElement("span");
      valueEl.className = "facts-compare-value";
      valueEl.textContent = isNonEmptyFactValue(value) ? String(value) : "—";
      cell.appendChild(valueEl);
      return cell;
    };

    if (equal) {
      const sameEl = document.createElement("span");
      sameEl.className = "facts-compare-same";
      sameEl.textContent = t("facts.compare.equal");
      labelEl.appendChild(sameEl);
    }

    row.append(makeCell("a", valueA), labelEl, makeCell("b", valueB));
    return row;
  }

  function createComparisonChips(label, groups) {
    const row = document.createElement("div");
    row.className = "facts-compare-row is-chips";
    const labelEl = document.createElement("div");
    labelEl.className = "facts-compare-label";
    labelEl.textContent = label;
    const [chipsA, chipsB, shared] = groups;
    const makeCell = (side, items) => {
      const cell = document.createElement("div");
      cell.className = `facts-compare-cell is-${side}`;
      if (!items.length) {
        cell.textContent = "—";
      }
      items.forEach((item) => {
        const chip = document.createElement("span");
        chip.className = "facts-compare-chip";
        chip.classList.toggle("is-shared", shared.has(item));
        chip.textContent = item;
        cell.appendChild(chip);
      });
      return cell;
    };
    row.append(makeCell("a", chipsA), labelEl, makeCell("b", chipsB));
    return row;
  }

  function renderComparison(pickerMode, dataA, dataB, { parentCountry = {}, onRemove, onSwap } = {}) {
    factsContentEl.innerHTML = "";
    const a = getComparisonProfile(pickerMode, dataA, parentCountry);
    const b = getComparisonProfile(pickerMode, dataB, parentCountry);
    const insightCopy = factsInsightCopy(getLocale());
    const formatInt = (value) => new Intl.NumberFormat(getComparisonLanguageTag(), { maximumFractionDigits: 0 }).format(value);

    const view = document.createElement("div");
    view.className = "facts-view facts-compare";
    view.setAttribute("aria-label", t("facts.compare.title", { a: a.name, b: b.name }));

    // Header: the two picks and a swap control between them.
    const head = document.createElement("div");
    head.className = "facts-compare-head";
    const swap = document.createElement("button");
    swap.type = "button";
    swap.className = "facts-compare-swap";
    swap.setAttribute("aria-label", t("facts.compare.swap"));
    swap.title = t("facts.compare.swap");
    const swapIcon = document.createElement("span");
    swapIcon.className = "facts-compare-swap-icon";
    swapIcon.setAttribute("aria-hidden", "true");
    swapIcon.textContent = "⇄";
    const swapVs = document.createElement("span");
    swapVs.className = "facts-compare-swap-vs";
    swapVs.setAttribute("aria-hidden", "true");
    swapVs.textContent = t("facts.compare.vs");
    swap.append(swapIcon, swapVs);
    swap.addEventListener("click", () => onSwap?.());
    head.append(createComparisonSide(a, "a", onRemove), swap, createComparisonSide(b, "b", onRemove));
    view.appendChild(head);

    // Relationship insights: a shared border, shared neighbours, and every
    // field on which the two agree.
    const insights = document.createElement("div");
    insights.className = "facts-compare-insights";
    const addInsight = (text, modifier = "") => {
      const chip = document.createElement("span");
      chip.className = `facts-compare-insight${modifier ? ` ${modifier}` : ""}`;
      chip.textContent = text;
      insights.appendChild(chip);
    };
    if (a.neighbors.includes(b.rawName) || b.neighbors.includes(a.rawName)) {
      addInsight(t("facts.compare.adjacent"), "is-adjacent");
    }
    const sharedNeighbors = a.neighbors.filter((item) => b.neighbors.includes(item));
    if (sharedNeighbors.length) {
      addInsight(`${t("facts.compare.sharedNeighbors")}: ${translateFactList(sharedNeighbors).join(", ")}`);
    }
    // "Landlocked" only counts as common ground when both are landlocked.
    const sameLabels = a.textFields
      .filter(([key, , valueA], index) => isNonEmptyFactValue(valueA)
        && (key !== "landlocked" || dataA.landlocked === "Ja")
        && String(valueA).trim().toLowerCase() === String(b.textFields[index]?.[2] ?? "").trim().toLowerCase())
      .map(([, label]) => label);
    if (sameLabels.length) {
      addInsight(`${t("facts.compare.inCommon")}: ${sameLabels.join(", ")}`, "is-common");
    }
    if (insights.children.length) {
      view.appendChild(insights);
    }

    // Headline numbers as ratio tiles, plus the areas drawn to scale.
    const popA = parseFactNumber(a.population);
    const popB = parseFactNumber(b.population);
    const areaA = parseFactNumber(a.area);
    const areaB = parseFactNumber(b.area);
    const stats = document.createElement("div");
    stats.className = "facts-compare-stats";
    const sideOf = (profile, value) => ({ name: profile.name, value });
    if (popA && popB) {
      stats.appendChild(createComparisonStat(t("facts.fields.population"), sideOf(a, popA), sideOf(b, popB), translateFactQuantity(a.population), translateFactQuantity(b.population)));
    }
    if (areaA && areaB) {
      stats.appendChild(createComparisonStat(t("facts.fields.area"), sideOf(a, areaA), sideOf(b, areaB), translateFactQuantity(a.area), translateFactQuantity(b.area)));
    }
    if (popA && popB && areaA && areaB) {
      const densityA = popA / areaA;
      const densityB = popB / areaB;
      stats.appendChild(createComparisonStat(
        insightCopy.density,
        sideOf(a, densityA),
        sideOf(b, densityB),
        `${formatInt(densityA)} ${insightCopy.people}`,
        `${formatInt(densityB)} ${insightCopy.people}`,
      ));
    }
    if (a.neighbors.length && b.neighbors.length) {
      stats.appendChild(createComparisonStat(
        pickerMode === "germany" ? t("facts.lists.neighborStates") : t("facts.fields.bordersCount"),
        sideOf(a, a.neighbors.length),
        sideOf(b, b.neighbors.length),
        formatInt(a.neighbors.length),
        formatInt(b.neighbors.length),
      ));
    }
    if (stats.children.length || (areaA && areaB)) {
      const glance = document.createElement("div");
      glance.className = "facts-compare-glance";
      if (stats.children.length) {
        glance.appendChild(stats);
      }
      if (areaA && areaB) {
        glance.appendChild(createComparisonSize(a, b, areaA, areaB));
      }
      view.appendChild(glance);
    }

    // Everything else, side by side.
    const rows = document.createElement("div");
    rows.className = "facts-compare-rows";
    a.textFields.forEach(([key, label, valueA], index) => {
      const valueB = b.textFields[index]?.[2];
      if (!isNonEmptyFactValue(valueA) && !isNonEmptyFactValue(valueB)) {
        return;
      }
      const row = createComparisonRow(label, valueA, valueB);
      row.dataset.field = key;
      rows.appendChild(row);
    });
    if (a.context.length || b.context.length) {
      const shared = new Set(a.context.filter((item) => b.context.includes(item)));
      rows.appendChild(createComparisonChips(t("facts.compare.memberships"), [a.context, b.context, shared]));
    }
    if (rows.children.length) {
      view.appendChild(rows);
    }

    factsContentEl.appendChild(view);
  }

  function renderFactsError() {
    factsContentEl.innerHTML = "";
    const error = document.createElement("div");
    error.className = "facts-error";
    error.textContent = t("facts.errors.loadFailed");
    factsContentEl.appendChild(error);
  }

  return {
    renderCountryFacts,
    renderEuropeOverview,
    renderWorldOverview,
    renderStateFacts,
    renderEuropeanCountryFacts,
    renderWorldCountryFacts,
    renderComparison,
    renderFactsError,
  };
}
