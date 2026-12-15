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
  // Expanded countries
  estland: [59.44, 24.75, "Europe/Tallinn"],
  lettland: [56.95, 24.11, "Europe/Riga"],
  litauen: [54.69, 25.28, "Europe/Vilnius"],
  moldawien: [47.01, 28.86, "Europe/Chisinau"],
  island: [64.15, -21.94, "Atlantic/Reykjavik"],
  malta: [35.9, 14.51, "Europe/Malta"],
  zypern: [35.19, 33.38, "Asia/Nicosia"],
  kosovo: [42.66, 21.17, "Europe/Belgrade"],
  nordkorea: [39.04, 125.76, "Asia/Pyongyang"],
  taiwan: [25.03, 121.57, "Asia/Taipei"],
  afghanistan: [34.53, 69.17, "Asia/Kabul"],
  nepal: [27.72, 85.32, "Asia/Kathmandu"],
  "sri-lanka": [6.89, 79.92, "Asia/Colombo"],
  bhutan: [27.47, 89.64, "Asia/Thimphu"],
  malediven: [4.18, 73.51, "Indian/Maldives"],
  usbekistan: [41.3, 69.24, "Asia/Tashkent"],
  turkmenistan: [37.96, 58.33, "Asia/Ashgabat"],
  kirgisistan: [42.87, 74.59, "Asia/Bishkek"],
  tadschikistan: [38.56, 68.77, "Asia/Dushanbe"],
  philippinen: [14.6, 120.98, "Asia/Manila"],
  myanmar: [19.76, 96.07, "Asia/Yangon"],
  malaysia: [3.14, 101.69, "Asia/Kuala_Lumpur"],
  kambodscha: [11.56, 104.92, "Asia/Phnom_Penh"],
  laos: [17.97, 102.63, "Asia/Vientiane"],
  singapur: [1.35, 103.82, "Asia/Singapore"],
  "timor-leste": [-8.56, 125.57, "Asia/Dili"],
  brunei: [4.9, 114.94, "Asia/Brunei"],
  irak: [33.31, 44.37, "Asia/Baghdad"],
  jemen: [15.37, 44.19, "Asia/Aden"],
  syrien: [33.51, 36.28, "Asia/Damascus"],
  jordanien: [31.95, 35.91, "Asia/Amman"],
  israel: [31.77, 35.21, "Asia/Jerusalem"],
  palaestina: [31.9, 35.2, "Asia/Hebron"],
  "vereinigte-arabische-emirate": [24.45, 54.38, "Asia/Dubai"],
  oman: [23.59, 58.38, "Asia/Muscat"],
  kuwait: [29.38, 47.98, "Asia/Kuwait"],
  katar: [25.29, 51.53, "Asia/Qatar"],
  bahrain: [26.23, 50.59, "Asia/Bahrain"],
  libanon: [33.89, 35.5, "Asia/Beirut"],
  georgien: [41.72, 44.78, "Asia/Tbilisi"],
  armenien: [40.18, 44.51, "Asia/Yerevan"],
  aserbaidschan: [40.41, 49.87, "Asia/Baku"],
  marokko: [34.02, -6.84, "Africa/Casablanca"],
  tunesien: [36.81, 10.18, "Africa/Tunis"],
  westsahara: [27.15, -13.2, "Africa/El_Aaiun"],
  ghana: [5.6, -0.19, "Africa/Accra"],
  elfenbeinkueste: [6.83, -5.29, "Africa/Abidjan"],
  senegal: [14.72, -17.47, "Africa/Dakar"],
  mali: [12.64, -8, "Africa/Bamako"],
  "burkina-faso": [12.37, -1.52, "Africa/Ouagadougou"],
  niger: [13.51, 2.13, "Africa/Niamey"],
  guinea: [9.64, -13.58, "Africa/Conakry"],
  benin: [6.5, 2.63, "Africa/Porto-Novo"],
  togo: [6.13, 1.22, "Africa/Lome"],
  "sierra-leone": [8.48, -13.23, "Africa/Freetown"],
  liberia: [6.3, -10.8, "Africa/Monrovia"],
  mauretanien: [18.09, -15.98, "Africa/Nouakchott"],
  gambia: [13.45, -16.58, "Africa/Banjul"],
  "guinea-bissau": [11.86, -15.6, "Africa/Bissau"],
  "kap-verde": [14.93, -23.51, "Atlantic/Cape_Verde"],
  kamerun: [3.87, 11.52, "Africa/Douala"],
  tschad: [12.13, 15.05, "Africa/Ndjamena"],
  "zentralafrikanische-republik": [4.39, 18.56, "Africa/Bangui"],
  angola: [-8.84, 13.23, "Africa/Luanda"],
  "republik-kongo": [-4.27, 15.28, "Africa/Brazzaville"],
  gabun: [0.42, 9.47, "Africa/Libreville"],
  aequatorialguinea: [3.75, 8.78, "Africa/Malabo"],
  namibia: [-22.56, 17.08, "Africa/Windhoek"],
  botswana: [-24.63, 25.91, "Africa/Gaborone"],
  lesotho: [-29.32, 27.48, "Africa/Maseru"],
  eswatini: [-26.31, 31.13, "Africa/Mbabane"],
  kenia: [-1.29, 36.82, "Africa/Nairobi"],
  tansania: [-6.16, 35.75, "Africa/Dar_es_Salaam"],
  uganda: [0.35, 32.58, "Africa/Kampala"],
  somalia: [2.05, 45.32, "Africa/Mogadishu"],
  suedsudan: [4.85, 31.57, "Africa/Juba"],
  ruanda: [-1.94, 30.06, "Africa/Kigali"],
  burundi: [-3.43, 29.93, "Africa/Bujumbura"],
  madagaskar: [-18.88, 47.51, "Indian/Antananarivo"],
  mosambik: [-25.97, 32.57, "Africa/Maputo"],
  malawi: [-13.96, 33.77, "Africa/Blantyre"],
  sambia: [-15.39, 28.32, "Africa/Lusaka"],
  simbabwe: [-17.83, 31.05, "Africa/Harare"],
  eritrea: [15.32, 38.93, "Africa/Asmara"],
  dschibuti: [11.59, 43.15, "Africa/Djibouti"],
  komoren: [-11.7, 43.26, "Indian/Comoro"],
  mauritius: [-20.16, 57.5, "Indian/Mauritius"],
  guatemala: [14.63, -90.51, "America/Guatemala"],
  honduras: [14.07, -87.21, "America/Tegucigalpa"],
  nicaragua: [12.11, -86.24, "America/Managua"],
  "el-salvador": [13.69, -89.22, "America/El_Salvador"],
  "costa-rica": [9.93, -84.09, "America/Costa_Rica"],
  panama: [8.98, -79.52, "America/Panama"],
  belize: [17.25, -88.77, "America/Belize"],
  kuba: [23.11, -82.37, "America/Havana"],
  "dominikanische-republik": [18.49, -69.93, "America/Santo_Domingo"],
  haiti: [18.54, -72.34, "America/Port-au-Prince"],
  jamaika: [18, -76.79, "America/Jamaica"],
  "trinidad-und-tobago": [10.66, -61.51, "America/Port_of_Spain"],
  bahamas: [25.04, -77.35, "America/Nassau"],
  ecuador: [-0.18, -78.47, "America/Guayaquil"],
  bolivien: [-16.5, -68.15, "America/La_Paz"],
  paraguay: [-25.26, -57.58, "America/Asuncion"],
  uruguay: [-34.9, -56.16, "America/Montevideo"],
  guyana: [6.8, -58.16, "America/Guyana"],
  suriname: [5.85, -55.2, "America/Paramaribo"],
  "papua-neuguinea": [-9.44, 147.18, "Pacific/Port_Moresby"],
  fidschi: [-18.14, 178.44, "Pacific/Fiji"],
  monaco: [43.73, 7.42, "Europe/Monaco"],
  "san-marino": [43.94, 12.46, "Europe/San_Marino"],
  "sao-tome-und-principe": [0.34, 6.73, "Africa/Sao_Tome"],
  seychellen: [-4.62, 55.45, "Indian/Mahe"],
  barbados: [13.1, -59.61, "America/Barbados"],
  "st-lucia": [14.01, -60.99, "America/St_Lucia"],
  grenada: [12.05, -61.75, "America/Grenada"],
  "st-vincent-und-die-grenadinen": [13.16, -61.23, "America/St_Vincent"],
  "antigua-und-barbuda": [17.12, -61.85, "America/Antigua"],
  dominica: [15.3, -61.39, "America/Dominica"],
  "st-kitts-und-nevis": [17.3, -62.72, "America/St_Kitts"],
  salomonen: [-9.43, 159.95, "Pacific/Guadalcanal"],
  vanuatu: [-17.73, 168.32, "Pacific/Efate"],
  samoa: [-13.83, -171.77, "Pacific/Apia"],
  tonga: [-21.14, -175.2, "Pacific/Tongatapu"],
  mikronesien: [6.92, 158.16, "Pacific/Pohnpei"],
  kiribati: [1.33, 172.98, "Pacific/Tarawa"],
  marshallinseln: [7.12, 171.37, "Pacific/Majuro"],
  palau: [7.5, 134.62, "Pacific/Palau"],
  nauru: [-0.55, 166.92, "Pacific/Nauru"],
  tuvalu: [-8.52, 179.2, "Pacific/Funafuti"],
  groenland: [64.18, -51.72, "America/Nuuk"],
  antarktika: [-77.85, 166.67, "Antarctica/McMurdo"],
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
