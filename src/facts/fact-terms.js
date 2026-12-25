// Display translations for raw facts data. The JSON files hold German source
// values (a few in English or without umlauts); every entry here gives the
// corrected German plus English and Croatian. Keys are the raw data values.

const term = (de, en, hr) => ({ de, en, hr });
const same = (value, hr = value) => ({ de: value, en: value, hr });

export const FACT_TERMS = {
  // Known for / nature / highlights (Germany and its states)
  Automobilindustrie: term("Automobilindustrie", "Automotive industry", "automobilska industrija"),
  Schwarzwald: term("Schwarzwald", "Black Forest", "Schwarzwald"),
  "Tübingen und Heidelberg": term("Tübingen und Heidelberg", "Tübingen and Heidelberg", "Tübingen i Heidelberg"),
  Bodensee: term("Bodensee", "Lake Constance", "Bodensko jezero"),
  "Schwäbische Alb": term("Schwäbische Alb", "Swabian Jura", "Švapska Alba"),
  Alpen: term("Alpen", "Alps", "Alpe"),
  Oktoberfest: same("Oktoberfest"),
  "Schloss Neuschwanstein": term("Schloss Neuschwanstein", "Neuschwanstein Castle", "dvorac Neuschwanstein"),
  "Bayerische Alpen": term("Bayerische Alpen", "Bavarian Alps", "Bavarske Alpe"),
  Allgau: same("Allgäu"),
  Frankenwald: term("Frankenwald", "Franconian Forest", "Franačka šuma"),
  Bundeshauptstadt: term("Bundeshauptstadt", "Federal capital", "savezni glavni grad"),
  Museumsinsel: term("Museumsinsel", "Museum Island", "Muzejski otok"),
  "Start-up-Szene": term("Start-up-Szene", "Start-up scene", "start-up scena"),
  Tiergarten: term("Tiergarten", "Tiergarten park", "park Tiergarten"),
  Havel: term("Havel", "Havel river", "rijeka Havel"),
  Muggelsee: term("Müggelsee", "Lake Müggelsee", "jezero Müggelsee"),
  Sanssouci: term("Sanssouci", "Sanssouci Palace", "palača Sanssouci"),
  Seenlandschaften: term("Seenlandschaften", "Lake landscapes", "jezerski krajolici"),
  Niederlausitz: term("Niederlausitz", "Lower Lusatia", "Donja Lužica"),
  Spreewald: same("Spreewald"),
  Uckermark: same("Uckermark"),
  "Havel-Landschaft": term("Havel-Landschaft", "Havel landscape", "krajolik rijeke Havel"),
  Hansestadt: term("Hansestadt", "Hanseatic city", "hanzeatski grad"),
  "Bremer Stadtmusikanten": term("Bremer Stadtmusikanten", "Town Musicians of Bremen", "Bremenski gradski svirači"),
  Hafenwirtschaft: term("Hafenwirtschaft", "Port economy", "lučko gospodarstvo"),
  Weser: term("Weser", "Weser river", "rijeka Weser"),
  Blockland: same("Blockland"),
  Burgerpark: same("Bürgerpark"),
  Hafen: term("Hafen", "Port", "luka"),
  Speicherstadt: term("Speicherstadt", "Speicherstadt warehouse district", "skladišna četvrt Speicherstadt"),
  Musicals: term("Musicals", "Musicals", "mjuzikli"),
  Elbe: term("Elbe", "Elbe river", "rijeka Laba"),
  Alster: term("Alster", "Alster lakes", "jezera Alster"),
  "Wattenmeer-Nahe": term("Nähe zum Wattenmeer", "Close to the Wadden Sea", "blizina Wattskog mora"),
  "Finanzplatz Frankfurt": term("Finanzplatz Frankfurt", "Frankfurt financial centre", "financijsko središte Frankfurt"),
  "Documenta-Nahe": term("documenta in Kassel", "documenta in Kassel", "documenta u Kasselu"),
  Kurstadte: term("Kurstädte", "Spa towns", "lječilišni gradovi"),
  Taunus: same("Taunus"),
  Rhon: same("Rhön"),
  Odenwald: same("Odenwald"),
  "Ostseebäder": term("Ostseebäder", "Baltic seaside resorts", "baltička ljetovališta"),
  Backsteingotik: term("Backsteingotik", "Brick Gothic", "opečna gotika"),
  Seenplatte: term("Seenplatte", "Lake district", "jezerski kraj"),
  "Ostseeküste": term("Ostseeküste", "Baltic coast", "baltička obala"),
  "Müritz-Nationalpark": term("Müritz-Nationalpark", "Müritz National Park", "Nacionalni park Müritz"),
  "Mecklenburgische Seenplatte": term("Mecklenburgische Seenplatte", "Mecklenburg Lake District", "Mecklenburško jezerje"),
  Messen: term("Messen", "Trade fairs", "sajmovi"),
  Pferdezucht: term("Pferdezucht", "Horse breeding", "uzgoj konja"),
  Harz: term("Harz", "Harz mountains", "gorje Harz"),
  "Lüneburger Heide": term("Lüneburger Heide", "Lüneburg Heath", "Lüneburška pustara"),
  "Nordseeküste": term("Nordseeküste", "North Sea coast", "obala Sjevernog mora"),
  Ruhrgebiet: term("Ruhrgebiet", "Ruhr area", "Porurje"),
  Medienstandort: term("Medienstandort", "Media hub", "medijsko središte"),
  Karneval: term("Karneval", "Carnival", "karneval"),
  Eifel: same("Eifel"),
  "Teutoburger Wald": term("Teutoburger Wald", "Teutoburg Forest", "Teutoburška šuma"),
  Sauerland: same("Sauerland"),
  Weinbau: term("Weinbau", "Winegrowing", "vinogradarstvo"),
  "Römische Geschichte": term("Römische Geschichte", "Roman history", "rimska povijest"),
  "Mainz und Trier": term("Mainz und Trier", "Mainz and Trier", "Mainz i Trier"),
  Mosel: term("Mosel", "Moselle", "Mozela"),
  "Pfälzerwald": term("Pfälzerwald", "Palatinate Forest", "Falačka šuma"),
  "Grenzlage zu Frankreich": term("Grenzlage zu Frankreich", "Border with France", "granica s Francuskom"),
  Industriekultur: term("Industriekultur", "Industrial heritage", "industrijska baština"),
  Kuche: term("Saarländische Küche", "Saarland cuisine", "saarlandska kuhinja"),
  Saarschleife: term("Saarschleife", "Saar loop", "zavoj rijeke Saar"),
  "Naturpark Saar-Hunsruck": term("Naturpark Saar-Hunsrück", "Saar-Hunsrück Nature Park", "Park prirode Saar-Hunsrück"),
  Bliestal: term("Bliestal", "Blies valley", "dolina Bliesa"),
  "Dresdner Barock": term("Dresdner Barock", "Dresden Baroque", "dresdenski barok"),
  "Leipziger Messe": term("Leipziger Messe", "Leipzig Trade Fair", "Leipziški sajam"),
  Mikroelektronik: term("Mikroelektronik", "Microelectronics", "mikroelektronika"),
  "Sächsische Schweiz": term("Sächsische Schweiz", "Saxon Switzerland", "Saska Švicarska"),
  Erzgebirge: term("Erzgebirge", "Ore Mountains", "Rudne gore"),
  Oberlausitz: term("Oberlausitz", "Upper Lusatia", "Gornja Lužica"),
  "Bauhaus Dessau": same("Bauhaus Dessau"),
  Reformationsgeschichte: term("Reformationsgeschichte", "Reformation history", "povijest reformacije"),
  Mitteldeutschland: term("Mitteldeutschland", "Central Germany", "središnja Njemačka"),
  "Elbe-Auen": term("Elbe-Auen", "Elbe floodplains", "poplavne nizine Labe"),
  Altmark: same("Altmark"),
  "Zwei Meere": term("Zwei Meere", "Two seas", "dva mora"),
  Hansegeschichte: term("Hansegeschichte", "Hanseatic history", "hanzeatska povijest"),
  "Kieler Woche": term("Kieler Woche", "Kiel Week", "Kielski tjedan"),
  "Holsteinische Schweiz": term("Holsteinische Schweiz", "Holstein Switzerland", "Holštajnska Švicarska"),
  "Klassik in Weimar": term("Klassik in Weimar", "Weimar Classicism", "vajmarski klasicizam"),
  Wartburg: term("Wartburg", "Wartburg Castle", "dvorac Wartburg"),
  "Optik und Technik": term("Optik und Technik", "Optics and technology", "optika i tehnologija"),
  "Thüringer Wald": term("Thüringer Wald", "Thuringian Forest", "Tirinška šuma"),
  Hainich: term("Hainich", "Hainich National Park", "Nacionalni park Hainich"),
  Rennsteig: term("Rennsteig", "Rennsteig trail", "staza Rennsteig"),
  "Brandenburger Tor": term("Brandenburger Tor", "Brandenburg Gate", "Brandenburška vrata"),
  "Kölner Dom": term("Kölner Dom", "Cologne Cathedral", "Kölnska katedrala"),
  Elbphilharmonie: same("Elbphilharmonie"),
  "Nord- und Ostseeküste": term("Nord- und Ostseeküste", "North Sea and Baltic coasts", "obale Sjevernog i Baltičkog mora"),
  Mittelgebirge: term("Mittelgebirge", "Low mountain ranges", "sredogorje"),
  Alpenrand: term("Alpenrand", "Alpine foothills", "podnožje Alpa"),
  // Europe / world highlights and nature
  Alpenraum: term("Alpenraum", "Alpine region", "alpska regija"),
  Mittelmeerraum: term("Mittelmeerraum", "Mediterranean region", "Sredozemlje"),
  Skandinavien: term("Skandinavien", "Scandinavia", "Skandinavija"),
  Mittelmeerkuesten: term("Mittelmeerküsten", "Mediterranean coasts", "sredozemne obale"),
  "New York City": term("New York City", "New York City", "New York"),
  Nairobi: same("Nairobi"),
  Amazonas: term("Amazonas", "Amazon", "Amazona"),
  Sahara: same("Sahara"),
  Himalaya: term("Himalaya", "Himalayas", "Himalaja"),
  Gobi: term("Gobi", "Gobi Desert", "pustinja Gobi"),
  "Tibetisches Hochland": term("Tibetisches Hochland", "Tibetan Plateau", "Tibetanska visoravan"),
  Kongobecken: term("Kongobecken", "Congo Basin", "porječje Konga"),
  Nil: term("Nil", "Nile", "Nil"),
  "Rotes Meer": term("Rotes Meer", "Red Sea", "Crveno more"),
  Anden: term("Anden", "Andes", "Ande"),
  "Große Seen": term("Große Seen", "Great Lakes", "Velika jezera"),
  "Karibisches Meer": term("Karibisches Meer", "Caribbean Sea", "Karipsko more"),
  Kapstadt: term("Kapstadt", "Cape Town", "Cape Town"),
  // Countries missing from the shared name lists
  Georgien: term("Georgien", "Georgia", "Gruzija"),
  Estland: term("Estland", "Estonia", "Estonija"),
  "Vereinigtes Königreich": term("Vereinigtes Königreich", "United Kingdom", "Ujedinjena Kraljevina"),
  Sambia: term("Sambia", "Zambia", "Zambija"),
  Dschibuti: term("Dschibuti", "Djibouti", "Džibuti"),
  Mosambik: term("Mosambik", "Mozambique", "Mozambik"),
  Kuwait: term("Kuwait", "Kuwait", "Kuvajt"),
  Eritrea: term("Eritrea", "Eritrea", "Eritreja"),
  Namibia: term("Namibia", "Namibia", "Namibija"),
  Botswana: term("Botswana", "Botswana", "Bocvana"),
  Eswatini: term("Eswatini", "Eswatini", "Esvatini"),
  Lesotho: term("Lesotho", "Lesotho", "Lesoto"),
  Ecuador: term("Ecuador", "Ecuador", "Ekvador"),
  Myanmar: term("Myanmar", "Myanmar", "Mjanmar"),
  "Europäische Union": term("Europäische Union", "European Union", "Europska unija"),
  "Vereinte Nationen": term("Vereinte Nationen", "United Nations", "Ujedinjeni narodi"),

  // Capitals and cities (German exonyms; some source values are English)
  Paris: term("Paris", "Paris", "Pariz"),
  Warschau: term("Warschau", "Warsaw", "Varšava"),
  Belgrad: term("Belgrad", "Belgrade", "Beograd"),
  Athen: term("Athen", "Athens", "Atena"),
  Sofia: term("Sofia", "Sofia", "Sofija"),
  Bukarest: term("Bukarest", "Bucharest", "Bukurešt"),
  Kyiv: term("Kiew", "Kyiv", "Kijev"),
  Moskau: term("Moskau", "Moscow", "Moskva"),
  "Brüssel": term("Brüssel", "Brussels", "Bruxelles"),
  Kopenhagen: term("Kopenhagen", "Copenhagen", "Kopenhagen"),
  Prag: term("Prag", "Prague", "Prag"),
  "Prague": term("Prag", "Prague", "Prag"),
  Rom: term("Rom", "Rome", "Rim"),
  Brussels: term("Brüssel", "Brussels", "Bruxelles"),
  Copenhagen: term("Kopenhagen", "Copenhagen", "Kopenhagen"),
  Lissabon: term("Lissabon", "Lisbon", "Lisabon"),
  Peking: term("Peking", "Beijing", "Peking"),
  Brasilia: term("Brasília", "Brasília", "Brasília"),
  "Neu-Delhi": term("Neu-Delhi", "New Delhi", "New Delhi"),
  Algier: term("Algier", "Algiers", "Alžir"),
  Riad: term("Riad", "Riyadh", "Rijad"),
  "Mexiko-Stadt": term("Mexiko-Stadt", "Mexico City", "Ciudad de México"),
  Jakarta: term("Jakarta", "Jakarta", "Džakarta"),
  Khartum: term("Khartum", "Khartoum", "Kartum"),
  Tripolis: term("Tripolis", "Tripoli", "Tripoli"),
  Ulaanbaatar: term("Ulaanbaatar", "Ulaanbaatar", "Ulan Bator"),
  Tokio: term("Tokio", "Tokyo", "Tokio"),
  Seoul: term("Seoul", "Seoul", "Seul"),
  Mogadischu: term("Mogadischu", "Mogadishu", "Mogadišu"),
  "Aşgabat": term("Aschgabat", "Ashgabat", "Ašgabat"),
  "Addis Abeba": term("Addis Abeba", "Addis Ababa", "Adis Abeba"),
  Kairo: term("Kairo", "Cairo", "Kairo"),
  "Pretoria, Kapstadt, Bloemfontein": term("Pretoria, Kapstadt, Bloemfontein", "Pretoria, Cape Town, Bloemfontein", "Pretorija, Cape Town, Bloemfontein"),
  "Santiago de Chile": term("Santiago de Chile", "Santiago", "Santiago"),
  "Washington, D.C.": same("Washington, D.C."),
  München: term("München", "Munich", "München"),
  Köln: term("Köln", "Cologne", "Köln"),
  Hannover: term("Hannover", "Hanover", "Hannover"),
  Teheran: term("Teheran", "Tehran", "Teheran"),
  "Chișinău": term("Chișinău", "Chișinău", "Kišinjev"),
  Nikosia: term("Nikosia", "Nicosia", "Nikozija"),
  Pristina: term("Pristina", "Pristina", "Priština"),
  Pjöngjang: term("Pjöngjang", "Pyongyang", "Pjongjang"),
  Taipeh: term("Taipeh", "Taipei", "Taipei"),
  Taschkent: term("Taschkent", "Tashkent", "Taškent"),
  Bischkek: term("Bischkek", "Bishkek", "Biškek"),
  Duschanbe: term("Duschanbe", "Dushanbe", "Dušanbe"),
  Singapur: term("Singapur", "Singapore", "Singapur"),
  Bagdad: term("Bagdad", "Baghdad", "Bagdad"),
  Damaskus: term("Damaskus", "Damascus", "Damask"),
  Jerusalem: term("Jerusalem", "Jerusalem", "Jeruzalem"),
  "Ostjerusalem / Ramallah": term("Ostjerusalem / Ramallah", "East Jerusalem / Ramallah", "Istočni Jeruzalem / Ramallah"),
  Maskat: term("Maskat", "Muscat", "Muskat"),
  "Kuwait-Stadt": term("Kuwait-Stadt", "Kuwait City", "Kuvajt"),
  Tiflis: term("Tiflis", "Tbilisi", "Tbilisi"),
  Jerewan: term("Jerewan", "Yerevan", "Erevan"),
  "Guatemala-Stadt": term("Guatemala-Stadt", "Guatemala City", "Guatemala"),
  "Panama-Stadt": term("Panama-Stadt", "Panama City", "Panama"),
  Havanna: term("Havanna", "Havana", "Havana"),
  "São Paulo": same("São Paulo"),
  "Keine (Forschungsstationen)": term("Keine (Forschungs\u00ADstationen)", "None (research stations)", "Nema (istraživačke postaje)"),
  "Keine (Vertragsgebiet)": term("Keine (Vertragsgebiet)", "None (treaty territory)", "Nema (ugovorno područje)"),
  "Englisch, Spanisch, Russisch u. a.": term("Englisch, Spanisch, Russisch u. a.", "English, Spanish, Russian, etc.", "engleski, španjolski, ruski i dr."),
  "Föderation Bosnien und Herzegowina": term("Föderation Bosnien und Herzegowina", "Federation of Bosnia and Herzegovina", "Federacija Bosne i Hercegovine"),
  "Québec": same("Québec"),
  "Hongkong": term("Hongkong", "Hong Kong", "Hong Kong"),
  "Kasan": term("Kasan", "Kazan", "Kazanj"),
  "Grosny": term("Grosny", "Grozny", "Grozni"),
  "Machatschkala": term("Machatschkala", "Makhachkala", "Mahačkala"),
  "Jakutsk": term("Jakutsk", "Yakutsk", "Jakutsk"),
  "Nord-Nikosia": term("Nord-Nikosia", "North Nicosia", "Sjeverna Nikozija"),
  "Sochumi": term("Sochumi", "Sukhumi", "Suhumi"),
  "Zchinwali": term("Zchinwali", "Tskhinvali", "Chinvali"),
  "Neufundland und Labrador": term("Neufundland und Labrador", "Newfoundland and Labrador", "Newfoundland i Labrador"),
  "Ontario": same("Ontario"),
  "New Brunswick": same("New Brunswick"),
  "Oregon": same("Oregon"),
  "Nevada": same("Nevada"),
  "Arizona": same("Arizona"),
  "New Mexico": term("New Mexico", "New Mexico", "Novi Meksiko"),
  "Oklahoma": same("Oklahoma"),
  "Arkansas": same("Arkansas"),
  "Louisiana": same("Louisiana"),
  "Georgia": same("Georgia"),
  "Alabama": same("Alabama"),
  "Pennsylvania": same("Pennsylvania"),
  "New Jersey": same("New Jersey"),
  "Connecticut": same("Connecticut"),
  "Massachusetts": same("Massachusetts"),
  "Vermont": same("Vermont"),
  "Wisconsin": same("Wisconsin"),
  "Indiana": same("Indiana"),
  "Kentucky": same("Kentucky"),
  "Missouri": same("Missouri"),
  "Iowa": same("Iowa"),
  "Wyoming": same("Wyoming"),
  "Utah": same("Utah"),
  "Nebraska": same("Nebraska"),
  "Kansas": same("Kansas"),
  "Idaho": same("Idaho"),
  "Aragonien": term("Aragonien", "Aragon", "Aragonija"),
  "Valencia": term("Valencia", "Valencia", "Valencija"),
  "Navarra": term("Navarra", "Navarre", "Navara"),
  "La Rioja": same("La Rioja"),
  "Kantabrien": term("Kantabrien", "Cantabria", "Kantabrija"),
  "Kastilien und León": term("Kastilien und León", "Castile and León", "Kastilja i León"),
  "Guangdong": same("Guangdong"),
  "Stawropol": term("Stawropol", "Stavropol", "Stavropolj"),
  "Krasnodar": same("Krasnodar"),
  "Samara": same("Samara"),
  "Uljanowsk": term("Uljanowsk", "Ulyanovsk", "Uljanovsk"),
  "Kirow": term("Kirow", "Kirov", "Kirov"),
  "Orenburg": same("Orenburg"),
  "Perm": same("Perm"),
  "Tscheljabinsk": term("Tscheljabinsk", "Chelyabinsk", "Čeljabinsk"),
  "Swerdlowsk": term("Swerdlowsk", "Sverdlovsk", "Sverdlovsk"),
  "Amur": same("Amur"),
  "Chabarowsk": term("Chabarowsk", "Khabarovsk", "Habarovsk"),
  "Magadan": same("Magadan"),
  "Krasnojarsk": term("Krasnojarsk", "Krasnoyarsk", "Krasnojarsk"),
  "Irkutsk": same("Irkutsk"),
  "Tschukotka": term("Tschukotka", "Chukotka", "Čukotka"),
  "Kalmückien": term("Kalmückien", "Kalmykia", "Kalmikija"),
  "Inguschetien": term("Inguschetien", "Ingushetia", "Ingušetija"),
  "Nordossetien": term("Nordossetien", "North Ossetia", "Sjeverna Osetija"),
  "Kabardino-Balkarien": term("Kabardino-Balkarien", "Kabardino-Balkaria", "Kabardino-Balkarija"),
  "Tschuwaschien": term("Tschuwaschien", "Chuvashia", "Čuvašija"),
  "Mari El": same("Mari El"),
  "Udmurtien": term("Udmurtien", "Udmurtia", "Udmurtija"),
  "Sankt Petersburg": term("Sankt Petersburg", "Saint Petersburg", "Sankt-Peterburg"),
  "Britisch-Kolumbien": term("Britisch-Kolumbien", "British Columbia", "Britanska Kolumbija"),
  "Yukon": same("Yukon"),
  "Washington": same("Washington"),
  "Maine": same("Maine"),
  "New Hampshire": same("New Hampshire"),
  "Berlin · Wien · Bern": term("Berlin · Wien · Bern", "Berlin · Vienna · Bern", "Berlin · Beč · Bern"),
  "Mehrere (EUR, RSD, BAM, MKD)": term("Mehrere (EUR, RSD, BAM, MKD)", "Multiple (EUR, RSD, BAM, MKD)", "Više valuta (EUR, RSD, BAM, MKD)"),
  "Euro (EUR), Schweizer Franken (CHF)": term("Euro (EUR), Schweizer Franken (CHF)", "Euro (EUR), Swiss franc (CHF)", "euro (EUR), švicarski franak (CHF)"),
  "Tschechische Krone (CZK), Euro (EUR)": term("Tschechische Krone (CZK), Euro (EUR)", "Czech koruna (CZK), Euro (EUR)", "češka kruna (CZK), euro (EUR)"),
  "Standardhochdeutsch, Schweizerdeutsch": term("Standardhochdeutsch, Schweizerdeutsch", "Standard German, Swiss German", "njemački, švicarski njemački"),
  "Normandie": term("Normandie", "Normandy", "Normandija"),
  "Pays de la Loire": same("Pays de la Loire"),
  "Sansibar-Stadt": term("Sansibar-Stadt", "Zanzibar City", "Zanzibar"),
  "Sealand-Dollar": term("Sealand-Dollar", "Sealand dollar", "sealandski dolar"),
  "Manx-Pfund / GBP": term("Manx-Pfund (GBP)", "Manx pound (GBP)", "manska funta (GBP)"),
  "Jersey-Pfund / GBP": term("Jersey-Pfund (GBP)", "Jersey pound (GBP)", "jerseyska funta (GBP)"),
  "Guernsey-Pfund / GBP": term("Guernsey-Pfund (GBP)", "Guernsey pound (GBP)", "guernseyska funta (GBP)"),
  "keine (.uk-Nähe)": term("Keine (Nordsee)", "None (North Sea)", "Nema (Sjeverno more)"),
  "— (UK +44)": term("+44 (Nordsee)", "+44 (North Sea)", "+44 (Sjeverno more)"),
  "Mitteleuropa": term("Mitteleuropa", "Central Europe", "Srednja Europa"),
  "Südamerika": term("Südamerika", "South America", "Južna Amerika"),
  "Südasien": term("Südasien", "South Asia", "Južna Azija"),

  // State parliaments
  "Landtag von Baden-Württemberg": term("Landtag von Baden-Württemberg", "State Parliament of Baden-Württemberg", "Zemaljski sabor Baden-Württemberga"),
  "Bayerischer Landtag": term("Bayerischer Landtag", "Bavarian State Parliament", "Zemaljski sabor Bavarske"),
  "Abgeordnetenhaus von Berlin": term("Abgeordnetenhaus von Berlin", "Berlin House of Representatives", "Zastupnički dom Berlina"),
  "Landtag Brandenburg": term("Landtag Brandenburg", "State Parliament of Brandenburg", "Zemaljski sabor Brandenburga"),
  "Bremische Bürgerschaft": term("Bremische Bürgerschaft", "Bremen Parliament (Bürgerschaft)", "Bremenski parlament (Bürgerschaft)"),
  "Hamburgische Bürgerschaft": term("Hamburgische Bürgerschaft", "Hamburg Parliament (Bürgerschaft)", "Hamburški parlament (Bürgerschaft)"),
  "Hessischer Landtag": term("Hessischer Landtag", "Hessian State Parliament", "Zemaljski sabor Hessena"),
  "Landtag Mecklenburg-Vorpommern": term("Landtag Mecklenburg-Vorpommern", "State Parliament of Mecklenburg-Western Pomerania", "Zemaljski sabor Mecklenburg-Prednje Pomeranije"),
  "Niedersächsischer Landtag": term("Niedersächsischer Landtag", "Lower Saxony State Parliament", "Zemaljski sabor Donje Saske"),
  "Landtag Nordrhein-Westfalen": term("Landtag Nordrhein-Westfalen", "State Parliament of North Rhine-Westphalia", "Zemaljski sabor Sjeverne Rajne-Vestfalije"),
  "Landtag Rheinland-Pfalz": term("Landtag Rheinland-Pfalz", "State Parliament of Rhineland-Palatinate", "Zemaljski sabor Porajnja-Falačke"),
  "Landtag des Saarlandes": term("Landtag des Saarlandes", "State Parliament of Saarland", "Zemaljski sabor Saarlanda"),
  "Sächsischer Landtag": term("Sächsischer Landtag", "Saxon State Parliament", "Zemaljski sabor Saske"),
  "Landtag von Sachsen-Anhalt": term("Landtag von Sachsen-Anhalt", "State Parliament of Saxony-Anhalt", "Zemaljski sabor Saske-Anhalta"),
  "Schleswig-Holsteinischer Landtag": term("Schleswig-Holsteinischer Landtag", "Schleswig-Holstein State Parliament", "Zemaljski sabor Schleswig-Holsteina"),
  "Thüringer Landtag": term("Thüringer Landtag", "Thuringian State Parliament", "Zemaljski sabor Tiringije"),

  // Anthems
  "Das Lied der Deutschen": term("Das Lied der Deutschen", "Song of the Germans (Das Lied der Deutschen)", "Pjesma Nijemaca (Das Lied der Deutschen)"),
  "Ode an die Freude": term("Ode an die Freude", "Ode to Joy", "Oda radosti"),
};

// Currency names by ISO code; shown as "Name (CODE)".
export const FACT_CURRENCIES = {
  EUR: term("Euro", "Euro", "euro"),
  GBP: term("Pfund Sterling", "Pound sterling", "funta sterlinga"),
  SEK: term("Schwedische Krone", "Swedish krona", "švedska kruna"),
  PLN: term("Złoty", "Polish złoty", "poljski zlot"),
  HUF: term("Forint", "Hungarian forint", "mađarska forinta"),
  BAM: term("Konvertible Mark", "Bosnia and Herzegovina convertible mark", "konvertibilna marka"),
  RSD: term("Serbischer Dinar", "Serbian dinar", "srpski dinar"),
  MKD: term("Mazedonischer Denar", "Macedonian denar", "makedonski denar"),
  ALL: term("Albanischer Lek", "Albanian lek", "albanski lek"),
  TRY: term("Türkische Lira", "Turkish lira", "turska lira"),
  RON: term("Rumänischer Leu", "Romanian leu", "rumunjski lej"),
  UAH: term("Hrywnja", "Ukrainian hryvnia", "ukrajinska grivnja"),
  RUB: term("Russischer Rubel", "Russian ruble", "ruski rubalj"),
  BYN: term("Belarussischer Rubel", "Belarusian ruble", "bjeloruski rubalj"),
  CZK: term("Tschechische Krone", "Czech koruna", "češka kruna"),
  DKK: term("Dänische Krone", "Danish krone", "danska kruna"),
  NOK: term("Norwegische Krone", "Norwegian krone", "norveška kruna"),
  CHF: term("Schweizer Franken", "Swiss franc", "švicarski franak"),
  CAD: term("Kanadischer Dollar", "Canadian dollar", "kanadski dolar"),
  USD: term("US-Dollar", "US dollar", "američki dolar"),
  CNY: term("Renminbi Yuan", "Renminbi yuan", "renminbi juan"),
  BRL: term("Brasilianischer Real", "Brazilian real", "brazilski real"),
  AUD: term("Australischer Dollar", "Australian dollar", "australski dolar"),
  INR: term("Indische Rupie", "Indian rupee", "indijska rupija"),
  ARS: term("Argentinischer Peso", "Argentine peso", "argentinski pezo"),
  DZD: term("Algerischer Dinar", "Algerian dinar", "alžirski dinar"),
  CDF: term("Kongolesischer Franc", "Congolese franc", "kongoanski franak"),
  SAR: term("Saudi-Riyal", "Saudi riyal", "saudijski rijal"),
  MXN: term("Mexikanischer Peso", "Mexican peso", "meksički pezo"),
  IDR: term("Indonesische Rupiah", "Indonesian rupiah", "indonezijska rupija"),
  SDG: term("Sudanesisches Pfund", "Sudanese pound", "sudanska funta"),
  LYD: term("Libyscher Dinar", "Libyan dinar", "libijski dinar"),
  IRR: term("Iranischer Rial", "Iranian rial", "iranski rijal"),
  MNT: term("Tögrög", "Mongolian tögrög", "mongolski tugrik"),
  JPY: term("Yen", "Japanese yen", "japanski jen"),
  KRW: term("Won", "South Korean won", "južnokorejski von"),
  PKR: term("Pakistanische Rupie", "Pakistani rupee", "pakistanska rupija"),
  BDT: term("Taka", "Bangladeshi taka", "bangladeška taka"),
  NGN: term("Naira", "Nigerian naira", "nigerijska naira"),
  ETB: term("Birr", "Ethiopian birr", "etiopski bir"),
  EGP: term("Ägyptisches Pfund", "Egyptian pound", "egipatska funta"),
  ZAR: term("Rand", "South African rand", "južnoafrički rand"),
  KZT: term("Tenge", "Kazakhstani tenge", "kazahstanski tenge"),
  PEN: term("Sol", "Peruvian sol", "peruanski sol"),
  COP: term("Kolumbianischer Peso", "Colombian peso", "kolumbijski pezo"),
  CLP: term("Chilenischer Peso", "Chilean peso", "čileanski pezo"),
  VES: term("Bolívar", "Venezuelan bolívar", "venezuelanski bolivar"),
  NZD: term("Neuseeland-Dollar", "New Zealand dollar", "novozelandski dolar"),
  THB: term("Baht", "Thai baht", "tajlandski baht"),
  VND: term("Dong", "Vietnamese đồng", "vijetnamski dong"),
  MDL: term("Moldauischer Leu", "Moldovan leu", "moldavski lej"),
  ISK: term("Isländische Krone", "Icelandic króna", "islandska kruna"),
  KPW: term("Nordkoreanischer Won", "North Korean won", "sjevernokorejski von"),
  TWD: term("Neuer Taiwan-Dollar", "New Taiwan dollar", "novotajvanski dolar"),
  AFN: term("Afghani", "Afghan afghani", "afgani"),
  NPR: term("Nepalesische Rupie", "Nepalese rupee", "nepalska rupija"),
  LKR: term("Sri-Lanka-Rupie", "Sri Lankan rupee", "šrilankanska rupija"),
  BTN: term("Ngultrum", "Bhutanese ngultrum", "butanski ngultrum"),
  MVR: term("Rufiyaa", "Maldivian rufiyaa", "maldivska rufija"),
  UZS: term("Sum", "Uzbekistani som", "uzbekistanski sum"),
  TMT: term("Turkmenistan-Manat", "Turkmenistani manat", "turkmenistanski manat"),
  KGS: term("Som", "Kyrgyzstani som", "kirgistanski som"),
  TJS: term("Somoni", "Tajikistani somoni", "tadžikistanski somoni"),
  PHP: term("Philippinischer Peso", "Philippine peso", "filipinski pezo"),
  MMK: term("Kyat", "Myanmar kyat", "mjanmarski kjat"),
  MYR: term("Ringgit", "Malaysian ringgit", "malezijski ringit"),
  KHR: term("Riel", "Cambodian riel", "kambodžanski rijel"),
  LAK: term("Kip", "Lao kip", "laoski kip"),
  SGD: term("Singapur-Dollar", "Singapore dollar", "singapurski dolar"),
  BND: term("Brunei-Dollar", "Brunei dollar", "brunejski dolar"),
  IQD: term("Irakischer Dinar", "Iraqi dinar", "irački dinar"),
  YER: term("Jemen-Rial", "Yemeni rial", "jemenski rijal"),
  SYP: term("Syrisches Pfund", "Syrian pound", "sirijska funta"),
  JOD: term("Jordanischer Dinar", "Jordanian dinar", "jordanski dinar"),
  ILS: term("Neuer Schekel", "Israeli new shekel", "novi izraelski šekel"),
  AED: term("VAE-Dirham", "UAE dirham", "dirham UAE-a"),
  OMR: term("Omanischer Rial", "Omani rial", "omanski rijal"),
  KWD: term("Kuwait-Dinar", "Kuwaiti dinar", "kuvajtski dinar"),
  QAR: term("Katar-Riyal", "Qatari riyal", "katarski rijal"),
  BHD: term("Bahrain-Dinar", "Bahraini dinar", "bahreinski dinar"),
  LBP: term("Libanesisches Pfund", "Lebanese pound", "libanonska funta"),
  GEL: term("Lari", "Georgian lari", "gruzijski lari"),
  AMD: term("Dram", "Armenian dram", "armenski dram"),
  AZN: term("Aserbaidschan-Manat", "Azerbaijani manat", "azerbajdžanski manat"),
  MAD: term("Marokkanischer Dirham", "Moroccan dirham", "marokanski dirham"),
  TND: term("Tunesischer Dinar", "Tunisian dinar", "tuniski dinar"),
  GHS: term("Ghana Cedi", "Ghanaian cedi", "ganski cedi"),
  XOF: term("CFA-Franc BCEAO", "West African CFA franc", "zapadnoafrički CFA franak"),
  GNF: term("Guinea-Franc", "Guinean franc", "gvinejski franak"),
  SLE: term("Leone", "Sierra Leonean leone", "sijeraleonski leone"),
  LRD: term("Liberianischer Dollar", "Liberian dollar", "liberijski dolar"),
  MRU: term("Ouguiya", "Mauritanian ouguiya", "mauritanska ugija"),
  GMD: term("Dalasi", "Gambian dalasi", "gambijski dalasi"),
  CVE: term("Kap-Verde-Escudo", "Cabo Verdean escudo", "zelenortski eskudo"),
  XAF: term("CFA-Franc BEAC", "Central African CFA franc", "srednjoafrički CFA franak"),
  AOA: term("Kwanza", "Angolan kwanza", "angolska kvanza"),
  NAD: term("Namibia-Dollar", "Namibian dollar", "namibijski dolar"),
  BWP: term("Pula", "Botswana pula", "bocvanska pula"),
  LSL: term("Loti", "Lesotho loti", "lesotski loti"),
  SZL: term("Lilangeni", "Swazi lilangeni", "esvatinijski lilangeni"),
  KES: term("Kenia-Schilling", "Kenyan shilling", "kenijski šiling"),
  TZS: term("Tansania-Schilling", "Tanzanian shilling", "tanzanijski šiling"),
  UGX: term("Uganda-Schilling", "Ugandan shilling", "ugandski šiling"),
  SOS: term("Somalia-Schilling", "Somali shilling", "somalijski šiling"),
  SSP: term("Südsudanesisches Pfund", "South Sudanese pound", "južnosudanska funta"),
  RWF: term("Ruanda-Franc", "Rwandan franc", "ruandski franak"),
  BIF: term("Burundi-Franc", "Burundian franc", "burundijski franak"),
  MGA: term("Ariary", "Malagasy ariary", "madagaskarski arijari"),
  MZN: term("Metical", "Mozambican metical", "mozambički metikal"),
  MWK: term("Malawi-Kwacha", "Malawian kwacha", "malavijska kvača"),
  ZMW: term("Sambia-Kwacha", "Zambian kwacha", "zambijska kvača"),
  ZWG: term("Simbabwe-Gold", "Zimbabwe Gold", "zimbabveanski zig"),
  ERN: term("Nakfa", "Eritrean nakfa", "eritrejska nakfa"),
  DJF: term("Dschibuti-Franc", "Djiboutian franc", "džibutski franak"),
  KMF: term("Komoren-Franc", "Comorian franc", "komorski franak"),
  MUR: term("Mauritius-Rupie", "Mauritian rupee", "mauricijuska rupija"),
  GTQ: term("Quetzal", "Guatemalan quetzal", "gvatemalski kecal"),
  HNL: term("Lempira", "Honduran lempira", "honduraška lempira"),
  NIO: term("Córdoba", "Nicaraguan córdoba", "nikaragvanska kordoba"),
  CRC: term("Costa-Rica-Colón", "Costa Rican colón", "kostarikanski kolon"),
  PAB: term("Balboa / US-Dollar", "Panamanian balboa / USD", "panamska balboa / USD"),
  BZD: term("Belize-Dollar", "Belize dollar", "belizeanski dolar"),
  CUP: term("Kubanischer Peso", "Cuban peso", "kubanski pezo"),
  DOP: term("Dominikanischer Peso", "Dominican peso", "dominikanski pezo"),
  HTG: term("Gourde", "Haitian gourde", "haićanski gurd"),
  JMD: term("Jamaika-Dollar", "Jamaican dollar", "jamajčanski dolar"),
  TTD: term("Trinidad-und-Tobago-Dollar", "Trinidad and Tobago dollar", "trinidadtobaški dolar"),
  BSD: term("Bahama-Dollar", "Bahamian dollar", "bahamski dolar"),
  BOB: term("Boliviano", "Bolivian boliviano", "bolivijski bolivijano"),
  PYG: term("Guaraní", "Paraguayan guaraní", "paragvajski gvarani"),
  UYU: term("Uruguayischer Peso", "Uruguayan peso", "urugvajski pezo"),
  GYD: term("Guyana-Dollar", "Guyanese dollar", "gvajanski dolar"),
  SRD: term("Suriname-Dollar", "Surinamese dollar", "surinamski dolar"),
  PGK: term("Kina", "Papua New Guinean kina", "papuanska kina"),
  FJD: term("Fidschi-Dollar", "Fijian dollar", "fidžijski dolar"),
  STN: term("Dobra", "São Tomé and Príncipe dobra", "saotomeška dobra"),
  SCR: term("Seychellen-Rupie", "Seychellois rupee", "sejšelska rupija"),
  BBD: term("Barbados-Dollar", "Barbadian dollar", "barbadoški dolar"),
  XCD: term("Ostkaribischer Dollar", "Eastern Caribbean dollar", "istočnokaripski dolar"),
  SBD: term("Salomonen-Dollar", "Solomon Islands dollar", "salomonski dolar"),
  VUV: term("Vatu", "Vanuatu vatu", "vanuatski vatu"),
  WST: term("Tala", "Samoan tālā", "samoanska tala"),
  TOP: term("Paʻanga", "Tongan paʻanga", "tonganska paʻanga"),
  HKD: term("Hongkong-Dollar", "Hong Kong dollar", "hongkonški dolar"),
  MOP: term("Macau-Pataca", "Macanese pataca", "makavska pataka"),
  XPF: term("CFP-Franc", "CFP franc", "CFP franak"),
  BMD: term("Bermuda-Dollar", "Bermudian dollar", "bermudski dolar"),
  GIP: term("Gibraltar-Pfund", "Gibraltar pound", "gibraltarska funta"),
  AWG: term("Aruba-Florin", "Aruban florin", "arupski florin"),
  SLS: term("Somaliland-Schilling", "Somaliland shilling", "somalilandski šiling"),
  PRB: term("Transnistrien-Rubel", "Transnistrian ruble", "pridnjestrovski rubalj"),
  FKP: term("Falkland-Pfund", "Falkland Islands pound", "falklandska funta"),
};

const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_EN_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_HR_GENITIVE = ["siječnja", "veljače", "ožujka", "travnja", "svibnja", "lipnja", "srpnja", "kolovoza", "rujna", "listopada", "studenoga", "prosinca"];

function languageTag(locale) {
  return locale === "hr" ? "hr-HR" : locale === "en" ? "en-GB" : "de-DE";
}

export function lookupFactTerm(value, locale) {
  const entry = FACT_TERMS[value];
  if (entry) {
    return entry[locale] || entry.de;
  }
  const currency = /^(.+?)\s*\(([A-Z]{3})\)$/.exec(value);
  const currencyEntry = currency && FACT_CURRENCIES[currency[2]];
  if (currencyEntry) {
    return `${currencyEntry[locale] || currencyEntry.de} (${currency[2]})`;
  }
  return null;
}

// "11.245.898", "1,41", "41.0", "1.1.2026" (German-style source numbers).
function localizeNumberToken(token, locale) {
  const date = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(token);
  if (date) {
    if (locale === "en") {
      return `${Number(date[1])} ${MONTHS_EN_SHORT[Number(date[2]) - 1]} ${date[3]}`;
    }
    return locale === "hr" ? `${token}.` : token;
  }
  if (/^\d{4}$/.test(token)) {
    return token;
  }
  let integer = "";
  let fraction = "";
  if (/^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(token)) {
    [integer, fraction = ""] = token.replace(/\./g, "").split(",");
  } else if (/^\d+,\d+$/.test(token)) {
    [integer, fraction] = token.split(",");
  } else if (/^\d+\.\d{1,2}$/.test(token)) {
    [integer, fraction] = token.split(".");
  } else if (/^\d+$/.test(token)) {
    integer = token;
  } else {
    return token;
  }
  const number = Number(`${integer}.${fraction || "0"}`);
  return new Intl.NumberFormat(languageTag(locale), {
    minimumFractionDigits: fraction.length,
    maximumFractionDigits: fraction.length,
  }).format(number);
}

const QUANTITY_WORDS = {
  de: [],
  en: [[/\bca\.\s*/g, "approx. "], [/\bMio\./g, "million"], [/\bMrd\./g, "billion"], [/\bMilliarden\b/g, "billion"], [/\bBillionen\b/g, "trillion"], [/\bMitte (\d{4})/g, "mid-$1"], [/\bin der EU\b/g, "in the EU"], [/\bLandfläche\b/g, "land area"]],
  hr: [[/\bca\.\s*/g, "oko "], [/\bMio\./g, "mil."], [/\bMrd\./g, "mlrd."], [/\bMilliarden\b/g, "milijardi"], [/\bBillionen\b/g, "bilijuna"], [/\bMitte (\d{4})/g, "sredina $1."], [/\bin der EU\b/g, "u EU-u"], [/\bLandfläche\b/g, "kopnene površine"]],
};

// Population, area, GDP: localized number format, units and words.
export function localizeFactQuantity(value, locale) {
  if (typeof value !== "string") {
    return value;
  }
  let text = value.replace(/\d[\d.,]*\d|\d/g, (token) => localizeNumberToken(token, locale));
  for (const [pattern, replacement] of QUANTITY_WORDS[locale] || []) {
    text = text.replace(pattern, replacement);
  }
  return text.replace(/\bkm2\b/g, "km²");
}

// "3. Oktober" -> "3 October" / "3. listopada".
export function localizeFactDate(value, locale) {
  if (typeof value !== "string") {
    return value;
  }
  const match = /^(\d{1,2})\.\s*(\p{L}+)$/u.exec(value.trim());
  const month = match ? MONTHS.indexOf(match[2]) : -1;
  if (month < 0 || locale === "de") {
    return value;
  }
  return locale === "en" ? `${match[1]} ${MONTHS_EN[month]}` : `${match[1]}. ${MONTHS_HR_GENITIVE[month]}`;
}

// "1990 in heutiger Form", "1993 (Europäische Union)", "1945 / 1949".
export function localizeFactYear(value, locale) {
  if (typeof value !== "string") {
    return value;
  }
  const current = /^(\d{4}) in heutiger Form$/.exec(value.trim());
  if (current) {
    return locale === "en" ? `${current[1]} (current form)` : locale === "hr" ? `${current[1]}. (današnji oblik)` : value;
  }
  const withNote = /^(\d{4}) \((.+)\)$/.exec(value.trim());
  if (withNote) {
    const note = lookupFactTerm(withNote[2], locale) || withNote[2];
    return `${withNote[1]} (${note})`;
  }
  return value;
}

// "MEZ / MESZ", "UTC+00:00 bis UTC+02:00".
export function localizeFactTimeZone(value, locale) {
  if (typeof value !== "string" || locale === "de") {
    return value;
  }
  if (value.trim() === "MEZ / MESZ") {
    return locale === "en" ? "CET / CEST" : "SEV / SELV";
  }
  return value.replace(/ bis /g, locale === "en" ? " to " : " do ");
}
