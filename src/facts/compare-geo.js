// Geography for the facts comparison: where each pick's capital lies
// (latitude, longitude, IANA time zone), the German states' names in all
// three app languages, and the small maths built on them (great-circle
// distance, compass bearing, live UTC offsets).

// [latitude, longitude, time zone] of the capital (seat of government),
// keyed by the facts id.
export const CAPITAL_GEO = {
  // German states
  "baden-wuerttemberg": [48.78, 9.18, "Europe/Berlin"],
  bayern: [48.14, 11.58, "Europe/Berlin"],
  berlin: [52.52, 13.4, "Europe/Berlin"],
  brandenburg: [52.39, 13.06, "Europe/Berlin"],
  bremen: [53.08, 8.8, "Europe/Berlin"],
  hamburg: [53.55, 9.99, "Europe/Berlin"],
  hessen: [50.08, 8.24, "Europe/Berlin"],
  "mecklenburg-vorpommern": [53.63, 11.41, "Europe/Berlin"],
  niedersachsen: [52.37, 9.73, "Europe/Berlin"],
  "nordrhein-westfalen": [51.23, 6.77, "Europe/Berlin"],
  "rheinland-pfalz": [49.99, 8.27, "Europe/Berlin"],
  saarland: [49.24, 6.99, "Europe/Berlin"],
  sachsen: [51.05, 13.74, "Europe/Berlin"],
  "sachsen-anhalt": [52.13, 11.62, "Europe/Berlin"],
  "schleswig-holstein": [54.32, 10.14, "Europe/Berlin"],
  thueringen: [50.98, 11.03, "Europe/Berlin"],
  // Europe
  frankreich: [48.86, 2.35, "Europe/Paris"],
  spanien: [40.42, -3.7, "Europe/Madrid"],
  england: [51.51, -0.13, "Europe/London"],
  schweden: [59.33, 18.07, "Europe/Stockholm"],
  polen: [52.23, 21.01, "Europe/Warsaw"],
  oesterreich: [48.21, 16.37, "Europe/Vienna"],
  ungarn: [47.5, 19.04, "Europe/Budapest"],
  kroatien: [45.81, 15.98, "Europe/Zagreb"],
  "bosnien-herzegowina": [43.86, 18.41, "Europe/Sarajevo"],
  serbien: [44.79, 20.45, "Europe/Belgrade"],
  nordmazedonien: [42, 21.43, "Europe/Skopje"],
  albanien: [41.33, 19.82, "Europe/Tirane"],
  griechenland: [37.98, 23.73, "Europe/Athens"],
  bulgarien: [42.7, 23.32, "Europe/Sofia"],
  tuerkei: [39.93, 32.86, "Europe/Istanbul"],
  rumaenien: [44.43, 26.1, "Europe/Bucharest"],
  ukraine: [50.45, 30.52, "Europe/Kiev"],
  russland: [55.76, 37.62, "Europe/Moscow"],
  weissrussland: [53.9, 27.56, "Europe/Minsk"],
  tschechien: [50.08, 14.44, "Europe/Prague"],
  slowakei: [48.15, 17.11, "Europe/Bratislava"],
  slowenien: [46.06, 14.51, "Europe/Ljubljana"],
  italien: [41.9, 12.5, "Europe/Rome"],
  niederlande: [52.37, 4.9, "Europe/Amsterdam"],
  belgien: [50.85, 4.35, "Europe/Brussels"],
  daenemark: [55.68, 12.57, "Europe/Copenhagen"],
  finnland: [60.17, 24.94, "Europe/Helsinki"],
  norwegen: [59.91, 10.75, "Europe/Oslo"],
  irland: [53.35, -6.26, "Europe/Dublin"],
  schweiz: [46.95, 7.45, "Europe/Zurich"],
  vatikanstadt: [41.9, 12.45, "Europe/Vatican"],
  portugal: [38.72, -9.14, "Europe/Lisbon"],
  montenegro: [42.44, 19.26, "Europe/Podgorica"],
  luxemburg: [49.61, 6.13, "Europe/Luxembourg"],
  liechtenstein: [47.14, 9.52, "Europe/Vaduz"],
  andorra: [42.51, 1.52, "Europe/Andorra"],
  // World
  kanada: [45.42, -75.7, "America/Toronto"],
  usa: [38.91, -77.04, "America/New_York"],
  china: [39.9, 116.41, "Asia/Shanghai"],
  brasilien: [-15.79, -47.88, "America/Sao_Paulo"],
  australien: [-35.28, 149.13, "Australia/Sydney"],
  indien: [28.61, 77.21, "Asia/Kolkata"],
  argentinien: [-34.6, -58.38, "America/Argentina/Buenos_Aires"],
  algerien: [36.75, 3.06, "Africa/Algiers"],
  "dr-kongo": [-4.44, 15.27, "Africa/Kinshasa"],
  "saudi-arabien": [24.71, 46.68, "Asia/Riyadh"],
  mexiko: [19.43, -99.13, "America/Mexico_City"],
  indonesien: [-6.21, 106.85, "Asia/Jakarta"],
  sudan: [15.5, 32.56, "Africa/Khartoum"],
  libyen: [32.89, 13.19, "Africa/Tripoli"],
  iran: [35.69, 51.39, "Asia/Tehran"],
  mongolei: [47.89, 106.91, "Asia/Ulaanbaatar"],
  japan: [35.68, 139.69, "Asia/Tokyo"],
  suedkorea: [37.57, 126.98, "Asia/Seoul"],
  pakistan: [33.68, 73.05, "Asia/Karachi"],
  bangladesch: [23.81, 90.41, "Asia/Dhaka"],
  nigeria: [9.08, 7.4, "Africa/Lagos"],
  aethiopien: [9.03, 38.74, "Africa/Addis_Ababa"],
  aegypten: [30.04, 31.24, "Africa/Cairo"],
  suedafrika: [-25.75, 28.19, "Africa/Johannesburg"],
  kasachstan: [51.17, 71.45, "Asia/Almaty"],
  peru: [-12.05, -77.04, "America/Lima"],
  kolumbien: [4.71, -74.07, "America/Bogota"],
  chile: [-33.45, -70.67, "America/Santiago"],
  venezuela: [10.48, -66.9, "America/Caracas"],
  neuseeland: [-41.29, 174.78, "Pacific/Auckland"],
  thailand: [13.76, 100.5, "Asia/Bangkok"],
  vietnam: [21.03, 105.85, "Asia/Ho_Chi_Minh"],
};

// German state names; the facts data holds the German ones only.
export const STATE_NAMES = {
  "baden-wuerttemberg": { de: "Baden-Württemberg", en: "Baden-Württemberg", hr: "Baden-Württemberg" },
  bayern: { de: "Bayern", en: "Bavaria", hr: "Bavarska" },
  berlin: { de: "Berlin", en: "Berlin", hr: "Berlin" },
  brandenburg: { de: "Brandenburg", en: "Brandenburg", hr: "Brandenburg" },
  bremen: { de: "Bremen", en: "Bremen", hr: "Bremen" },
  hamburg: { de: "Hamburg", en: "Hamburg", hr: "Hamburg" },
  hessen: { de: "Hessen", en: "Hesse", hr: "Hessen" },
  "mecklenburg-vorpommern": { de: "Mecklenburg-Vorpommern", en: "Mecklenburg-Western Pomerania", hr: "Mecklenburg-Zapadno Pomorje" },
  niedersachsen: { de: "Niedersachsen", en: "Lower Saxony", hr: "Donja Saska" },
  "nordrhein-westfalen": { de: "Nordrhein-Westfalen", en: "North Rhine-Westphalia", hr: "Sjeverna Rajna-Vestfalija" },
  "rheinland-pfalz": { de: "Rheinland-Pfalz", en: "Rhineland-Palatinate", hr: "Porajnje-Falačka" },
  saarland: { de: "Saarland", en: "Saarland", hr: "Saarland" },
  sachsen: { de: "Sachsen", en: "Saxony", hr: "Saska" },
  "sachsen-anhalt": { de: "Sachsen-Anhalt", en: "Saxony-Anhalt", hr: "Saska-Anhalt" },
  "schleswig-holstein": { de: "Schleswig-Holstein", en: "Schleswig-Holstein", hr: "Schleswig-Holstein" },
  thueringen: { de: "Thüringen", en: "Thuringia", hr: "Tiringija" },
};

// Where in Germany a state lies, as standalone labels (the facts locales
// hold sentence fragments such as "u središtu").
export const STATE_REGIONS = {
  Mitte: { de: "Mitte Deutschlands", en: "Central Germany", hr: "Središnja Njemačka" },
  Mitteldeutschland: { de: "Mitteldeutschland", en: "East-central Germany", hr: "Srednja Njemačka" },
  Norden: { de: "Norddeutschland", en: "Northern Germany", hr: "Sjeverna Njemačka" },
  Nordosten: { de: "Nordostdeutschland", en: "North-eastern Germany", hr: "Sjeveroistočna Njemačka" },
  Nordwesten: { de: "Nordwestdeutschland", en: "North-western Germany", hr: "Sjeverozapadna Njemačka" },
  Osten: { de: "Ostdeutschland", en: "Eastern Germany", hr: "Istočna Njemačka" },
  Südosten: { de: "Südostdeutschland", en: "South-eastern Germany", hr: "Jugoistočna Njemačka" },
  Südwesten: { de: "Südwestdeutschland", en: "South-western Germany", hr: "Jugozapadna Njemačka" },
  Westen: { de: "Westdeutschland", en: "Western Germany", hr: "Zapadna Njemačka" },
};

// World population (UN estimate, 2024), for "share of humanity".
export const WORLD_POPULATION = 8.1e9;

const EARTH_RADIUS_KM = 6371;
const toRadians = (degrees) => (degrees * Math.PI) / 180;

export function getCapitalGeo(id) {
  const entry = CAPITAL_GEO[id];
  return entry ? { lat: entry[0], lon: entry[1], timeZone: entry[2] } : null;
}

// Great-circle distance in km.
export function distanceKm(a, b) {
  const dLat = toRadians(b.lat - a.lat);
  const dLon = toRadians(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Initial compass bearing from a to b, 0–360° clockwise from north.
export function bearingDegrees(a, b) {
  const φ1 = toRadians(a.lat);
  const φ2 = toRadians(b.lat);
  const Δλ = toRadians(b.lon - a.lon);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

// 0 = N, 1 = NE … 7 = NW.
export function compassPoint(bearing) {
  return Math.round(bearing / 45) % 8;
}

// Current UTC offset of a time zone in minutes (DST included), or null.
export function utcOffsetMinutes(timeZone, date = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
    }).formatToParts(date);
    const get = (type) => Number(parts.find((part) => part.type === type)?.value);
    const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"));
    return Math.round((asUtc - Math.floor(date.getTime() / 60000) * 60000) / 60000);
  } catch {
    return null;
  }
}
