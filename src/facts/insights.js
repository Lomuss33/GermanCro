// Snapshot of memberships. Recheck against the linked official rosters when updating facts.
const EU = new Set("frankreich spanien schweden polen oesterreich ungarn kroatien griechenland bulgarien rumaenien tschechien slowakei slowenien italien niederlande belgien daenemark finnland irland portugal luxemburg estland lettland litauen malta zypern".split(" "));
const EURO = new Set("frankreich spanien oesterreich kroatien griechenland bulgarien slowenien italien niederlande belgien finnland irland portugal luxemburg slowakei estland lettland litauen malta zypern".split(" "));
const SCHENGEN = new Set("frankreich spanien schweden polen oesterreich ungarn kroatien griechenland bulgarien rumaenien tschechien slowakei slowenien italien niederlande belgien daenemark finnland portugal luxemburg norwegen schweiz liechtenstein estland lettland litauen malta island".split(" "));
const NATO = new Set("frankreich spanien schweden polen ungarn kroatien griechenland bulgarien rumaenien tschechien slowakei slowenien italien niederlande belgien daenemark finnland norwegen portugal luxemburg montenegro albanien nordmazedonien tuerkei kanada usa estland lettland litauen island".split(" "));

const COPY = {
  de: { density: "Bevölkerungs\u00ADdichte", size: "Größe im Vergleich", roughly: "etwa", times: "× Deutschland", share: "% von Deutschland", people: "Einw./km²", context: "Einordnung", federal: "Bundesland · Deutschland", constituent: "Landesteil · Vereinigtes Königreich", usState: "Bundesstaat · USA", ruRepublic: "Republik · Russland", bihEntity: "Entität · Bosnien-Herzegowina", esRegion: "Autonome Gemeinschaft · Spanien", frRegion: "Region · Frankreich", itRegion: "Autonome Region · Italien", gbCrown: "Kronbesitzung · Großbritannien", caProvince: "Provinz · Kanada", eu: "EU", euro: "Eurozone", schengen: "Schengen", nato: "NATO", un: "UN" },
  en: { density: "Population density", size: "Size compared", roughly: "about", times: "× Germany", share: "% of Germany", people: "people/km²", context: "In context", federal: "Federal state · Germany", constituent: "Constituent country · United Kingdom", usState: "U.S. State · United States", ruRepublic: "Republic · Russia", bihEntity: "Entity · Bosnia and Herzegovina", esRegion: "Autonomous community · Spain", frRegion: "Region · France", itRegion: "Autonomous region · Italy", gbCrown: "Crown dependency · British Isles", caProvince: "Province · Canada", eu: "EU", euro: "Euro area", schengen: "Schengen", nato: "NATO", un: "UN" },
  hr: { density: "Gustoća naseljenosti", size: "Usporedba površine", roughly: "oko", times: "× Njemačka", share: "% Njemačke", people: "stan./km²", context: "Pripadnost", federal: "Savezna pokrajina · Njemačka", constituent: "Dio zemlje · Ujedinjena Kraljevina", usState: "Savezna država · SAD", ruRepublic: "Republika · Rusija", bihEntity: "Entitet · Bosna i Hercegovina", esRegion: "Autonomna zajednica · Španjolska", frRegion: "Regija · Francuska", itRegion: "Autonomna regija · Italija", gbCrown: "Krunski posjed · Britansko otočje", caProvince: "Pokrajina · Kanada", eu: "EU", euro: "Eurozona", schengen: "Schengen", nato: "NATO", un: "UN" },
};

export function factsInsightCopy(locale) {
  return COPY[locale] || COPY.de;
}

export function parseFactNumber(value) {
  const match = String(value ?? "").match(/(\d[\d.,]*)\s*(Mio\.|Mrd\.)?/i);
  if (!match) return null;
  const raw = match[1];
  const grouped = /^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(raw);
  const number = Number((grouped ? raw.replace(/\./g, "") : raw).replace(",", "."))
    * (/Mrd/i.test(match[2] || "") ? 1e9 : /Mio/i.test(match[2] || "") ? 1e6 : 1);
  return Number.isFinite(number) && number > 0 ? number : null;
}

export function createNumericalInsights(population, area, germanyArea, locale) {
  const copy = factsInsightCopy(locale);
  const people = parseFactNumber(population);
  const squareKm = parseFactNumber(area);
  const referenceArea = parseFactNumber(germanyArea);
  const formatter = new Intl.NumberFormat(locale === "hr" ? "hr-HR" : locale === "en" ? "en-GB" : "de-DE", { maximumFractionDigits: 0 });
  const insights = [];
  if (people && squareKm && people / squareKm >= 1) {
    insights.push({ label: copy.density, value: `${formatter.format(Math.round(people / squareKm))} ${copy.people}` });
  }
  if (squareKm && referenceArea && Math.abs(squareKm - referenceArea) / referenceArea > 0.005) {
    const ratio = squareKm / referenceArea;
    const languageTag = locale === "hr" ? "hr-HR" : locale === "en" ? "en-GB" : "de-DE";
    const percent = ratio * 100;
    const format = new Intl.NumberFormat(languageTag, { maximumFractionDigits: percent < 1 ? 2 : percent < 10 ? 1 : 0 });
    const smallSize = percent < 0.01 ? `<${format.format(0.01)}` : format.format(percent);
    insights.push({ label: copy.size, value: ratio < 1 ? `${copy.roughly} ${smallSize} ${copy.share}` : `${copy.roughly} ${new Intl.NumberFormat(languageTag, { maximumFractionDigits: 1 }).format(ratio)} ${copy.times}` });
  }
  return insights;
}

const NON_UN_PLACES = new Set([
  "vatikanstadt", "taiwan", "palaestina", "kosovo", "westsahara", "groenland", "antarktika",
  "hongkong", "macau", "puerto-rico", "faeroeer", "franzoesisch-polynesien", "neukaledonien",
  "gibraltar", "bermuda", "aruba", "nordzypern", "transnistrien", "abchasien", "suedossetien",
  "somaliland", "kurdistan-region",
  "herceg-bosna", "jugoslawien", "dach", "benelux", "tschechoslowakei",
  "falklandinseln", "sealand", "sansibar", "osterinsel",
]);

const SUBDIVISION_CONTEXT = {
  england: "constituent",
  schottland: "constituent",
  wales: "constituent",
  nordirland: "constituent",
  "republika-srpska": "bihEntity",
  "foederation-bih": "bihEntity",
  katalonien: "esRegion",
  baskenland: "esRegion",
  korsika: "frRegion",
  bretagne: "frRegion",
  sardinien: "itRegion",
  sizilien: "itRegion",
  "isle-of-man": "gbCrown",
  jersey: "gbCrown",
  guernsey: "gbCrown",
  kalifornien: "usState",
  texas: "usState",
  florida: "usState",
  "new-york": "usState",
  alaska: "usState",
  hawaii: "usState",
  illinois: "usState",
  colorado: "usState",
  tatarstan: "ruRepublic",
  tschetschenien: "ruRepublic",
  baschkortostan: "ruRepublic",
  dagestan: "ruRepublic",
  jakutien: "ruRepublic",
  quebec: "caProvince",
};

export function getPlaceContext(kind, id, locale) {
  const copy = factsInsightCopy(locale);
  if (kind === "state") return [{ label: copy.federal }];
  if (kind === "eu" || kind === "world" || kind === "continent") return [];
  const subdivisionKey = SUBDIVISION_CONTEXT[id];
  if (subdivisionKey) return [{ label: copy[subdivisionKey] }];
  if (NON_UN_PLACES.has(id)) return [];
  const german = kind === "germany";
  const member = (set) => german || set.has(id);
  const badges = [{ label: copy.un, url: "https://www.un.org/about-us/member-states" }];
  if (member(EU)) badges.push({ label: copy.eu, url: "https://european-union.europa.eu/principles-countries-history/eu-countries_en" });
  if (member(EURO)) badges.push({ label: copy.euro, url: "https://european-union.europa.eu/institutions-law-budget/euro/countries-using-euro_en" });
  if (member(SCHENGEN)) badges.push({ label: copy.schengen, url: "https://home-affairs.ec.europa.eu/policies/schengen/schengen-area_en" });
  if (member(NATO)) badges.push({ label: copy.nato, url: "https://www.nato.int/en/about-us/organization/nato-member-countries" });
  return badges;
}
