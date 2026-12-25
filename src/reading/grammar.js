// Reading mode, grammar side: a small rule-based analyser for German,
// English and Croatian sentences. It needs no server and no key, so it runs
// for every visitor of the static site. It is a learning aid, not a parser:
// it finds what a learner should notice (the finite verb and where it
// stands, verb brackets, clause types, case after articles and
// prepositions, clitics) and leaves the rest unmarked rather than guessing.
// Pure functions, no DOM: unit-tested in tests/reading-grammar.test.js.

// ── German tables ──────────────────────────────────────────────────────
// Case codes: N nominative, A accusative, D dative, G genitive.
// Gender codes: m, f, n, pl.
const DE_ARTICLES = {
  der: ["N.m", "D.f", "G.f", "G.pl"],
  die: ["N.f", "A.f", "N.pl", "A.pl"],
  das: ["N.n", "A.n"],
  den: ["A.m", "D.pl"],
  dem: ["D.m", "D.n"],
  des: ["G.m", "G.n"],
};
const DE_DER_ENDINGS = {
  er: ["N.m", "D.f", "G.f", "G.pl"],
  e: ["N.f", "A.f", "N.pl", "A.pl"],
  es: ["N.n", "A.n", "G.m", "G.n"],
  en: ["A.m", "D.pl"],
  em: ["D.m", "D.n"],
};
const DE_EIN_ENDINGS = {
  "": ["N.m", "N.n", "A.n"],
  e: ["N.f", "A.f", "N.pl", "A.pl"],
  en: ["A.m", "D.pl"],
  em: ["D.m", "D.n"],
  er: ["D.f", "G.f", "G.pl"],
  es: ["G.m", "G.n"],
};
const DE_DER_STEMS = ["dies", "jen", "jed", "welch", "manch", "solch", "all"];
const DE_EIN_STEMS = ["ein", "kein", "mein", "dein", "sein", "ihr", "unser", "eur", "euer", "Ihr"];

// Contracted preposition + article: the article fixes the case.
const DE_CONTRACTIONS = {
  im: { prep: "in", codes: ["D.m", "D.n"] },
  am: { prep: "an", codes: ["D.m", "D.n"] },
  vom: { prep: "von", codes: ["D.m", "D.n"] },
  zum: { prep: "zu", codes: ["D.m", "D.n"] },
  beim: { prep: "bei", codes: ["D.m", "D.n"] },
  zur: { prep: "zu", codes: ["D.f"] },
  ins: { prep: "in", codes: ["A.n"] },
  ans: { prep: "an", codes: ["A.n"] },
  aufs: { prep: "auf", codes: ["A.n"] },
  übers: { prep: "über", codes: ["A.n"] },
};

// Which case a preposition takes: A, D, G, or AD for two-way prepositions
// (accusative for direction, dative for location).
const DE_PREPOSITIONS = {
  durch: "A", für: "A", gegen: "A", ohne: "A", um: "A", bis: "A", entlang: "A",
  aus: "D", bei: "D", mit: "D", nach: "D", seit: "D", von: "D", zu: "D", gegenüber: "D", ab: "D", außer: "D", samt: "D", gemäß: "D",
  an: "AD", auf: "AD", hinter: "AD", in: "AD", neben: "AD", über: "AD", unter: "AD", vor: "AD", zwischen: "AD",
  während: "G", wegen: "G", trotz: "G", statt: "G", anstatt: "G", innerhalb: "G", außerhalb: "G", aufgrund: "G",
  oberhalb: "G", unterhalb: "G", infolge: "G", mithilfe: "G", anhand: "G", bezüglich: "G", seitens: "G", laut: "D",
};

const DE_SUBORDINATORS = new Set([
  "dass", "weil", "wenn", "als", "ob", "obwohl", "obgleich", "damit", "nachdem", "bevor", "ehe", "da", "falls",
  "sobald", "solange", "seitdem", "indem", "sodass", "wobei", "wodurch", "womit", "wofür", "worauf", "wie", "wo",
  "wohin", "woher", "warum", "weshalb", "wieso", "was", "wer", "bis", "während", "sofern", "soweit", "je",
]);
const DE_COORDINATORS = new Set(["und", "oder", "aber", "denn", "sondern", "doch", "sowie"]);
const DE_RELATIVES = new Set(["der", "die", "das", "dem", "den", "dessen", "deren", "denen", "welcher", "welche", "welches", "welchem", "welchen"]);
const DE_PRONOUNS = {
  ich: "N", du: "N", er: "N", wir: "N", ihr: "N", man: "N", es: "NA", sie: "NA",
  mich: "A", dich: "A", ihn: "A", uns: "AD", euch: "AD", mir: "D", dir: "D", ihm: "D", ihnen: "D",
};
const DE_SEPARABLE = new Set([
  "ab", "an", "auf", "aus", "bei", "ein", "fest", "fort", "her", "hin", "los", "mit", "nach", "vor", "weg", "zu",
  "zurück", "zusammen", "weiter", "dar", "statt", "teil", "vorbei", "hervor", "heraus", "herum", "empor", "kennen", "frei",
]);

// Finite forms of the auxiliaries and modal verbs: [lemma, tense].
const DE_FINITE = (() => {
  const map = new Map();
  const add = (lemma, tense, forms) => forms.split(" ").forEach((form) => map.set(form, { lemma, tense }));
  add("sein", "present", "bin bist ist sind seid");
  add("sein", "past", "war warst waren wart");
  add("sein", "subjunctive", "sei seiest seien wäre wärest wären wäret");
  add("haben", "present", "habe hast hat haben habt");
  add("haben", "past", "hatte hattest hatten hattet");
  add("haben", "subjunctive", "hätte hättest hätten hättet");
  add("werden", "present", "werde wirst wird werden werdet");
  add("werden", "past", "wurde wurdest wurden wurdet");
  add("werden", "subjunctive", "würde würdest würden würdet");
  add("können", "present", "kann kannst können könnt");
  add("können", "past", "konnte konntest konnten konntet");
  add("können", "subjunctive", "könnte könntest könnten könntet");
  add("müssen", "present", "muss musst müssen müsst");
  add("müssen", "past", "musste musstest mussten musstet");
  add("müssen", "subjunctive", "müsste müssten");
  add("sollen", "present", "soll sollst sollen sollt");
  add("sollen", "past", "sollte solltest sollten solltet");
  add("wollen", "present", "will willst wollen wollt");
  add("wollen", "past", "wollte wolltest wollten wolltet");
  add("dürfen", "present", "darf darfst dürfen dürft");
  add("dürfen", "past", "durfte durften");
  add("dürfen", "subjunctive", "dürfte dürften");
  add("mögen", "present", "mag magst mögen mögt");
  add("mögen", "subjunctive", "möchte möchtest möchten möchtet");
  add("lassen", "present", "lässt lasst lassen");
  add("lassen", "past", "ließ ließen");
  return map;
})();
const DE_MODALS = new Set(["können", "müssen", "sollen", "wollen", "dürfen", "mögen", "lassen"]);

const DE_FUNCTION_WORDS = new Set([
  ...Object.keys(DE_ARTICLES), ...Object.keys(DE_PREPOSITIONS), ...Object.keys(DE_CONTRACTIONS), ...DE_SUBORDINATORS,
  ...DE_COORDINATORS, ...Object.keys(DE_PRONOUNS),
  "ein", "eine", "einen", "einem", "einer", "eines", "nicht", "auch", "nur", "noch", "schon", "sehr", "so", "dann",
  "heute", "hier", "dort", "oft", "immer", "bereits", "etwa", "vor", "allem", "zudem", "jedoch", "ebenfalls", "meist",
  "meistens", "sich", "zu", "es", "kein", "keine", "mehr", "viele", "einige", "wieder", "erst", "fast", "zum", "teil",
  "bzw", "usw", "ca", "z", "b", "d", "h", "u", "a", "etc", "vgl", "sog", "insbesondere", "beispielsweise", "etwa",
  "rund", "knapp", "über", "unter", "mehrere", "beiden", "beide", "sowohl", "weder", "noch", "nach", "je",
]);

const DE_PARTICIPLE = /^(?:(?:ab|an|auf|aus|bei|ein|fest|fort|her|hin|los|mit|nach|vor|weg|zu|zurück|zusammen|weiter|dar|statt|teil|vorbei|hervor|heraus|herum|empor|frei)?ge\p{Ll}{2,}(?:t|en)|\p{Ll}{3,}iert|(?:ab|an|auf|aus|bei|ein|fest|fort|her|hin|los|mit|nach|vor|weg|zu|zurück|zusammen|weiter|dar)?(?:be|ver|er|ent|zer|miss|emp|über|unter|hinter|wider)\p{Ll}{2,}(?:t|en))$/u;
const DE_INFINITIVE = /^\p{Ll}{2,}(?:en|ern|eln)$/u;
// A participle in -en has one of the strong stems (gegangen, beschrieben);
// "gewinnen", "bestehen" and "verwenden" are infinitives.
const DE_STRONG = new RegExp(`(?:${("gang stand nomm komm geb schrieb trieb blieb schied stieg schien wies hob schob bot flog zog bog log "
  + "schloss floss goss noss schoss broch sproch stoch troff worf storb worb dorb borg holf golt fund bund wund sung klung sunk "
  + "trunk sprung drung schwund lung zwung wonn gonn ronn schwomm griff pfiff schnitt litt ritt stritt riss biss schliss glich "
  + "strich wich gess mess les seh tret bet leg sess fall halt lass rat schlaf lauf ruf stoß fahr lad trag schlag wachs wasch "
  + "grab hau fang hang wog schwor lor fress fror bor schmolz schwoll quoll flocht wund mied lieh dieh zieh spann schaff").split(" ").join("|")})en$`, "u");
// The same letters as an infinitive that is far more common than the participle.
const DE_PLAIN_INFINITIVES = new Set("gehen geben gefallen bekommen erhalten behalten enthalten vergeben ergeben betreten vertreten beraten verraten".split(" "));
const DE_ADVERBS_IN_EN = new Set("morgen gestern außen innen hinten vorn oben unten eben selten sieben zusammen".split(" "));
// Verbs of movement and change build their perfect with "sein". Any other
// participle after "sein" describes a state ("ist geöffnet").
const DE_PERFECT_WITH_SEIN = new RegExp(`(?:${("gang komm kehr reis fahr flog lauf rannt schwomm wander sprung klettert stieg stürzt fall sunk "
  + "land start folgt flohen flüchtet eilt zog wachs storb worden wesen blieb stand schwund schien scheh passiert lung glückt scheiter "
  + "schlaf wacht heil alter platzt explodiert schmolz loschen frier fror gegn wich treten drung brochen rutscht").split(" ").join("|")})(?:en|t|et)?$`, "u");
const DE_STATE_AFTER_SEIN = /(?:verstanden|gestanden|unterbrochen|verbrochen|umgeben|angezogen|bezogen|ausgezogen|überzogen|erzogen|entzogen|gebrochen|versprochen|vertreten|betreten|beschienen)$/u;

const DE_NOT_PARTICIPLE = new Set("bekannt unbekannt beliebt berühmt verwandt bereit gesamt genug gerecht überhaupt".split(" "));
const looksLikeGermanParticiple = (word) => DE_PARTICIPLE.test(word) && !DE_NOT_PARTICIPLE.has(word);

function isGermanParticiple(word) {
  if (!looksLikeGermanParticiple(word)) return false;
  return !word.endsWith("en") || (DE_STRONG.test(word) && !DE_PLAIN_INFINITIVES.has(word));
}

// ── English tables ─────────────────────────────────────────────────────
const EN_AUX = (() => {
  const map = new Map();
  const add = (lemma, tense, forms) => forms.split(" ").forEach((form) => map.set(form, { lemma, tense }));
  add("be", "present", "am is are 's 're");
  add("be", "past", "was were");
  add("be", "base", "be been being");
  add("have", "present", "have has 've");
  add("have", "past", "had");
  add("do", "present", "do does");
  add("do", "past", "did");
  add("will", "modal", "will would shall should can could may might must 'll");
  return map;
})();
const EN_IRREGULAR_PARTICIPLES = new Set(("been done made built known seen given taken found written born held led grown become begun "
  + "brought bought caught chosen drawn driven eaten fallen felt fought forgotten gone got gotten heard hidden kept laid left lost "
  + "meant met paid put read run said sent set shown sold spoken spent stood struck taught told thought understood won worn "
  + "thrown flown sung drunk swum broken frozen stolen woken risen ridden shaken beaten bitten bound fed fled hung lent lit "
  + "sought shot shut slept split spread sunk sat").split(" "));
// These only look like "reading" and "walked".
const EN_NOT_ING = new Set(("during nothing something anything everything king ring spring string thing evening morning interesting "
  + "surprising outstanding exciting boring charming amazing missing willing lasting ceiling wing sibling").split(" "));
const EN_LY_VERBS = new Set("apply supply rely fly reply comply multiply imply".split(" "));
const EN_BETWEEN = new Set(("not n't also still already often never always only just been be being have even soon sometimes otherwise "
  + "now then well first ever perhaps").split(" "));
const EN_NOT_A_VERB = new Set(("the a an no any some many most more much all i you he she it we they this that these those there "
  + "their his her its our my your best least such to").split(" "));
const EN_NOT_ED = new Set("indeed hundred need speed seed feed breed sacred naked wicked".split(" "));
const EN_SUBORDINATORS = new Set(["that", "because", "although", "though", "when", "while", "if", "since", "after", "before",
  "until", "unless", "whereas", "where", "whether", "once", "as"]);
const EN_RELATIVES = new Set(["which", "who", "whom", "whose"]);
const EN_COORDINATORS = new Set(["and", "or", "but", "so", "yet", "nor"]);
const EN_PREPOSITIONS = new Set(("in on at by for with from to of about into over under between through during without "
  + "within against among across after before behind beyond near since toward towards upon around").split(" "));
const EN_SUBJECT_PRONOUNS = new Set(["i", "you", "he", "she", "it", "we", "they"]);

// ── Croatian tables ────────────────────────────────────────────────────
const HR_CLITIC_AUX = {
  sam: "biti", si: "biti", je: "biti", smo: "biti", ste: "biti", su: "biti",
  nisam: "biti", nisi: "biti", nije: "biti", nismo: "biti", niste: "biti", nisu: "biti",
};
const HR_FUTURE_AUX = new Set(["ću", "ćeš", "će", "ćemo", "ćete", "neću", "nećeš", "neće", "nećemo", "nećete"]);
const HR_CONDITIONAL_AUX = new Set(["bih", "bi", "bismo", "biste"]);
const HR_PRONOUN_CLITICS = new Set(["me", "te", "ga", "nas", "vas", "ih", "mi", "ti", "mu", "joj", "nam", "vam", "im", "se", "li"]);
// Cases: G genitive, D dative, A accusative, L locative, I instrumental.
const HR_PREPOSITIONS = {
  u: "AL", na: "AL", o: "AL", po: "AL", pri: "L", prema: "DL", k: "D", ka: "D", kroz: "A", niz: "A", uz: "A",
  iz: "G", od: "G", do: "G", bez: "G", kod: "G", oko: "G", blizu: "G", zbog: "G", tijekom: "G", nakon: "G",
  prije: "G", poslije: "G", iza: "G", ispod: "G", iznad: "G", izvan: "G", unutar: "G", osim: "G", radi: "G",
  između: "GI", s: "IG", sa: "IG", nad: "IA", pod: "IA", pred: "IA", za: "AIG", među: "IA",
};
const HR_SUBORDINATORS = new Set(["da", "jer", "ako", "kad", "kada", "dok", "iako", "premda", "čim", "kako", "gdje", "što",
  "budući", "ukoliko", "mada", "pošto", "otkad"]);
const HR_RELATIVES = /^(?:koj(?:i|a|e|eg|ega|em|emu|im|ima|ih|u|oj|om)|čij(?:i|a|e|eg|em|im|ih|u))$/u;
const HR_COORDINATORS = new Set(["i", "a", "ali", "ili", "pa", "te", "nego", "već"]);
const HR_L_PARTICIPLE = /^\p{L}{2,}(?:ao|io|uo|eo|la|lo|li|le)$/u;
const HR_INFINITIVE = /^\p{L}{1,}(?:ti|ći)$/u;
// Everyday nouns, adjectives and small words that end like "radila" or "pisati".
const HR_NOT_PARTICIPLE = new Set(("škola škole školi selo sela djelo dijelo djela tijelo tijela odijelo čelo staklo ogledalo vozilo vozila mjerilo "
  + "pravilo pravila načelo načela sjedalo jela jelo vila vile hotela kapitala materijala festivala kanala modela skala obala obale obali "
  + "dio udio posao ugao orao zao studio radio video mala malo mali male bijela bijelo bijeli bijele cijela cijelo cijeli cijele topla toplo "
  + "topli tople svijetla svijetlo svijetli svijetle vesela veselo veseli vesele zrela zrelo zreli zrele debela debelo debeli debele kisela "
  + "kiselo kiseli kisele okrugla okruglo okrugli okrugle nagla naglo nagli nagle svela ostalo ostali ostale ostala zemlje polje ulje more "
  + "tesla nikola venezuela danijela mirela gabrijela hoteli vrlo negoli signala penala nula nuli podrijetla podrijetlo porijekla porijeklo "
  + "krila krilo sila sile žila tla tlo svjetla svjetlo stabla stablo tlu ali ili dalje bolje više nedjelja obitelji roditelji prijatelji učitelji ljudi hvala pola ukupno milijuna").split(" "));
const HR_NOT_INFINITIVE = /osti$|^(?:kući|noći|sreći|većini|većoj|veći|treći|sljedeći|vijesti|vlasti|obavijesti|svijesti|ti|sati|gosti|česti|čisti|isti|žuti|šesti|peti|deveti|deseti|kuti|puti|braći|vrući|budući)$/u;
// Words that show that the one before is not a preposition: "Ivan radi u …",
// "Prije je tu …".
const HR_NOT_AFTER_PREPOSITION = new Set("je su sam smo ste si se bi će i ili ali a kao u na po o od do iz s sa za kod li ga ih mu joj im nam vam".split(" "));

const isCapitalized = (word) => /^\p{Lu}/u.test(word);
const lower = (word) => String(word).toLowerCase();

// ── Shared: clauses ────────────────────────────────────────────────────
// Split a token list (from text.js tokenize) into clauses at , ; and :.
// Words in parentheses are an aside (names, translations, dates) and
// belong to no clause; a dash does not end a clause.
function splitClauses(tokens) {
  const clauses = [];
  let current = [];
  let depth = 0;
  const flush = () => {
    if (current.length) {
      clauses.push(current);
      current = [];
    }
  };
  tokens.forEach((token) => {
    if (token.word) {
      if (depth === 0) current.push(token.index);
      return;
    }
    for (const char of token.text) {
      if (char === "(" || char === "[") depth += 1;
      else if ((char === ")" || char === "]") && depth > 0) depth -= 1;
      else if (depth === 0 && /[,;:]/.test(char)) flush();
    }
  });
  flush();
  return clauses;
}

// Languages that do not always put a comma before a clause (English
// "that"/"which", Croatian "jer"/"da"): split further where such a word
// starts a new clause.
function splitAtClauseWords(clauses, startsClause) {
  const result = [];
  clauses.forEach((clause) => {
    let current = [];
    clause.forEach((index, position) => {
      if (position > 0 && current.length && startsClause(index)) {
        result.push(current);
        current = [];
      }
      current.push(index);
    });
    if (current.length) {
      result.push(current);
    }
  });
  return result;
}

function germanCodesFor(word) {
  const w = lower(word);
  if (DE_ARTICLES[w]) {
    return DE_ARTICLES[w];
  }
  for (const stem of DE_DER_STEMS) {
    if (w.startsWith(stem) && DE_DER_ENDINGS[w.slice(stem.length)] && w.length - stem.length <= 2) {
      return DE_DER_ENDINGS[w.slice(stem.length)];
    }
  }
  for (const stem of DE_EIN_STEMS) {
    const s = stem.toLowerCase();
    if (w.startsWith(s) && Object.hasOwn(DE_EIN_ENDINGS, w.slice(s.length)) && w.length - s.length <= 2) {
      return DE_EIN_ENDINGS[w.slice(s.length)];
    }
  }
  return null;
}

function narrowByPreposition(codes, prepCases) {
  const allowed = prepCases.split("");
  const narrowed = codes.filter((code) => allowed.includes(code[0]));
  return narrowed.length ? narrowed : codes;
}

// Noun phrase starting at a determiner: through adjectives to the first
// capitalised word (the noun). Returns the noun index or -1.
function findNounAfter(words, from, end, limit = 6) {
  for (let i = from; i <= end && i < from + limit; i += 1) {
    if (isCapitalized(words[i])) {
      return i;
    }
    if (DE_FUNCTION_WORDS.has(lower(words[i])) && !/^\d/.test(words[i])) {
      return -1;
    }
  }
  return -1;
}

// End (exclusive) of the first constituent of a German main clause, i.e.
// the "Vorfeld" before the finite verb.
function germanVorfeldEnd(words, start, end) {
  let i = start;
  if (DE_COORDINATORS.has(lower(words[i]))) {
    i += 1;
  }
  const constituentFrom = i;
  const nounPhrase = (j) => {
    if (j > end) {
      return j;
    }
    const w = words[j];
    if (germanCodesFor(w)) {
      const noun = findNounAfter(words, j + 1, end);
      if (noun < 0) {
        return j + 1;
      }
      j = noun + 1;
    } else if (isCapitalized(w) || /^\d/.test(w)) {
      j += 1;
      while (j <= end && isCapitalized(words[j]) && !DE_FINITE.has(lower(words[j]))) {
        j += 1;
      }
    } else {
      return j + 1;
    }
    while (j <= end && /^\d/.test(words[j])) {
      j += 1;
    }
    // Genitive attribute ("die Samen der Kaffeepflanze") and coordination ("Röst- und Mahlgrad").
    if (j <= end && ["des", "der"].includes(lower(words[j])) && findNounAfter(words, j + 1, end) > 0) {
      j = findNounAfter(words, j + 1, end) + 1;
    }
    if (j < end && ["und", "oder", "sowie"].includes(lower(words[j]))
      && (isCapitalized(words[j + 1]) || germanCodesFor(words[j + 1]))) {
      return nounPhrase(j + 1);
    }
    return j;
  };
  let w = lower(words[i]);
  if (w === "je" && DE_PREPOSITIONS[lower(words[i + 1])]) {
    i += 1;
    w = lower(words[i]);
  }
  if (DE_PREPOSITIONS[w] || DE_CONTRACTIONS[w]) {
    return { end: nounPhrase(i + 1), from: constituentFrom, kind: "pp" };
  }
  if (DE_PRONOUNS[w] && i === constituentFrom) {
    return { end: i + 1, from: constituentFrom, kind: DE_PRONOUNS[w].includes("N") ? "pronoun" : "other" };
  }
  if (germanCodesFor(w) || isCapitalized(words[i]) || /^\d/.test(w)) {
    const after = nounPhrase(i);
    return { end: after, from: constituentFrom, kind: "np" };
  }
  return { end: i + 1, from: constituentFrom, kind: "other" };
}

function isGermanVerbLike(word) {
  const w = lower(word);
  // No finite verb ends in -er, -em or -es: "großer", "einiger" are adjectives.
  return DE_FINITE.has(w) || (!isCapitalized(word) && !DE_FUNCTION_WORDS.has(w) && !germanCodesFor(w)
    && !/(?:er|em|es)$/u.test(w) && /\p{L}/u.test(w) && !/^\d/.test(w));
}

// German commas also separate list items ("braunes, psychotropes Getränk")
// and appositions. Rejoin chunks that cannot be clauses: a short piece
// that does not open a clause joins the one before, and a subordinate or
// relative clause runs on until a verb closes it.
function mergeGermanClauses(chunks, words) {
  const opensClause = (chunk, position) => {
    const first = lower(words[chunk[0]]);
    const second = lower(words[chunk[1]] ?? "");
    if (DE_SUBORDINATORS.has(first) && !(DE_PREPOSITIONS[first] && (germanCodesFor(second) || DE_CONTRACTIONS[second]))) return "sub";
    if (position > 0 && (DE_RELATIVES.has(first) || (DE_PREPOSITIONS[first] && DE_RELATIVES.has(second)))) return "rel";
    return "";
  };
  const endsWithVerb = (chunk) => {
    const last = words[chunk[chunk.length - 1]];
    return !isCapitalized(last) && isGermanVerbLike(last);
  };
  const merged = [];
  let open = false;
  chunks.forEach((chunk, position) => {
    const starts = opensClause(chunk, position);
    const previous = merged[merged.length - 1];
    const continuesShortOpening = previous && !starts && DE_FINITE.has(lower(words[chunk[0]])) && previous.length <= 4
      && !opensClause(previous, 0) && !previous.some((i) => DE_FINITE.has(lower(words[i])));
    if (previous && (open || continuesShortOpening || (!starts && chunk.length <= 3 && !chunk.some((i) => DE_FINITE.has(lower(words[i])))))) {
      previous.push(...chunk);
      open = open && !endsWithVerb(previous);
      return;
    }
    merged.push([...chunk]);
    open = Boolean(starts) && !endsWithVerb(chunk);
  });
  return merged;
}

function analyzeGerman(tokens, words) {
  const roles = new Map();
  const cases = new Map();
  const notes = [];
  const clauses = mergeGermanClauses(splitClauses(tokens), words);

  const clauseEnds = new Set(clauses.map((clause) => clause[clause.length - 1]));

  // Noun phrases with their possible cases, narrowed by a preposition.
  words.forEach((word, i) => {
    const w = lower(word);
    const contraction = DE_CONTRACTIONS[w];
    const prepCases = DE_PREPOSITIONS[w];
    if (contraction || prepCases) {
      const next = i + 1;
      const detCodes = contraction ? contraction.codes : germanCodesFor(words[next] || "");
      // "… steht um sechs auf": the end of a separable verb.
      if (!contraction && DE_SEPARABLE.has(w) && clauseEnds.has(i)) return;
      roles.set(i, "prep");
      if (contraction) {
        const noun = findNounAfter(words, i + 1, words.length - 1);
        if (noun > 0) {
          for (let j = i + 1; j <= noun; j += 1) cases.set(j, contraction.codes);
          notes.push({ type: "prepCase", words: [i, noun], prep: contraction.prep, contraction: w, cases: contraction.codes[0][0], codes: contraction.codes });
        }
      } else if (detCodes) {
        const noun = findNounAfter(words, next + 1, words.length - 1);
        const codes = narrowByPreposition(detCodes, prepCases);
        if (noun > 0) {
          for (let j = next; j <= noun; j += 1) cases.set(j, codes);
          notes.push({ type: "prepCase", words: [i, noun], prep: w, cases: prepCases, codes });
        }
      } else {
        const noun = isCapitalized(words[next] || "") ? next : findNounAfter(words, next, words.length - 1, 3);
        if (noun > 0) {
          for (let j = next; j <= noun; j += 1) roles.set(j, "np");
        }
        notes.push({ type: "prepCase", words: [i, noun > 0 ? noun : i], prep: w, cases: prepCases, codes: [] });
      }
    }
  });
  // A der/die/das right after a comma starts a relative clause; it is
  // not an article there.
  const clauseStarts = new Set(clauses.slice(1).map((clause) => clause[0]));
  words.forEach((word, i) => {
    if (cases.has(i)) {
      return;
    }
    const codes = germanCodesFor(word);
    if (!codes || (clauseStarts.has(i) && DE_RELATIVES.has(lower(word)))) {
      return;
    }
    const noun = findNounAfter(words, i + 1, words.length - 1);
    if (noun > 0) {
      for (let j = i; j <= noun; j += 1) cases.set(j, codes);
    }
  });

  let previousKind = "";
  clauses.forEach((clause, clauseIndex) => {
    const start = clause[0];
    const end = clause[clause.length - 1];
    const first = lower(words[start]);
    const second = lower(words[start + 1] || "");
    let kind = "main";
    // "während des Krieges", "bis zum Ende", "da war …": a preposition or
    // adverb, not a conjunction, when an article or a verb follows.
    const usedAsPreposition = DE_PREPOSITIONS[first] && (germanCodesFor(second) || DE_CONTRACTIONS[second] || DE_PREPOSITIONS[second]);
    const usedAsAdverb = first === "da" && DE_FINITE.has(second);
    if (DE_SUBORDINATORS.has(first) && !usedAsPreposition && !usedAsAdverb && !(first === "je" && DE_PREPOSITIONS[second])) {
      kind = "sub";
    } else if (clauseIndex > 0 && (DE_RELATIVES.has(first) || (DE_PREPOSITIONS[first] && DE_RELATIVES.has(second)))) {
      kind = "rel";
    } else if (clauseIndex > 0 && (lower(words[end - 1]) === "zu" || /^\p{Ll}+zu\p{Ll}+en$/u.test(words[end]) && DE_SEPARABLE.has(words[end].split("zu")[0]))
      && !clause.some((i) => DE_FINITE.has(lower(words[i])))) {
      kind = "inf";
    }

    const clauseKind = kind;
    const afterSubordinate = previousKind === "sub" && clauseIndex > 0;
    previousKind = clauseKind;
    if (kind === "main") {
      if (clause.length < 2) {
        return;
      }
      // After a leading subordinate clause, that clause fills the first
      // position and the verb comes straight away ("Wenn es regnet, bleibe ich …").
      const vorfeld = afterSubordinate && isGermanVerbLike(words[start]) && !isCapitalized(words[start])
        ? { end: start, from: start, kind: "clause" }
        : germanVorfeldEnd(words, start, end);
      // Skip words of a parenthetical aside between the first position and the verb.
      const inClause = new Set(clause);
      let finite = vorfeld.end;
      while (finite <= end && !inClause.has(finite)) finite += 1;
      if (finite > end || !isGermanVerbLike(words[finite])) {
        return;
      }
      roles.set(finite, "verb");
      // Subject: a nominative-capable Vorfeld phrase, else the pronoun or
      // noun phrase right after the verb.
      const markSubject = (from, to) => {
        for (let j = from; j < to; j += 1) {
          if (!roles.has(j) || roles.get(j) === "np") roles.set(j, "subject");
        }
      };
      let subject = null;
      if ((vorfeld.kind === "np" && (!cases.get(vorfeld.from) || cases.get(vorfeld.from).some((c) => c[0] === "N")))
        || vorfeld.kind === "pronoun") {
        subject = [vorfeld.from, vorfeld.end];
      } else if (finite + 1 <= end) {
        const after = lower(words[finite + 1]);
        if (DE_PRONOUNS[after]?.includes("N")) {
          subject = [finite + 1, finite + 2];
        } else if (germanCodesFor(after) && germanCodesFor(after).some((c) => c[0] === "N")) {
          const noun = findNounAfter(words, finite + 2, end);
          if (noun > 0) subject = [finite + 1, noun + 1];
        }
      }
      if (subject) {
        markSubject(subject[0], subject[1]);
        notes.push({ type: "subject", words: [subject[0], subject[1] - 1] });
      }
      notes.push({ type: vorfeld.kind === "clause" ? "v2AfterClause" : "v2", words: [finite, finite], clause: [start, end] });

      // Right bracket: participle, infinitive or separable particle at the end.
      const finiteInfo = DE_FINITE.get(lower(words[finite]));
      const tail = [];
      for (let j = end; j > finite; j -= 1) {
        if (!inClause.has(j)) continue;
        const w = words[j];
        const lw = lower(w);
        if (isCapitalized(w) || DE_FUNCTION_WORDS.has(lw) && !DE_SEPARABLE.has(lw) && lw !== "zu") break;
        const isParticiple = looksLikeGermanParticiple(lw);
        const isInfinitive = DE_INFINITIVE.test(lw) && !DE_ADVERBS_IN_EN.has(lw);
        const isParticle = DE_SEPARABLE.has(lw) && j === end && !finiteInfo;
        if ((finiteInfo && (isParticiple || isInfinitive || lw === "worden")) || isParticle) {
          tail.unshift(j);
          if (isParticle) break;
        } else {
          break;
        }
      }
      if (tail.length) {
        tail.forEach((j) => roles.set(j, "verb-end"));
        const last = lower(words[tail[tail.length - 1]]);
        let construction = null;
        if (!finiteInfo && DE_SEPARABLE.has(last)) {
          construction = "separable";
        } else if (finiteInfo) {
          const firstOfTail = lower(words[tail[0]]);
          // After "haben" and "sein" nothing but a participle can stand here.
          const partFirst = finiteInfo.lemma === "werden" ? isGermanParticiple(firstOfTail) : looksLikeGermanParticiple(firstOfTail);
          const isState = finiteInfo.lemma === "sein" && (!DE_PERFECT_WITH_SEIN.test(firstOfTail) || DE_STATE_AFTER_SEIN.test(firstOfTail));
          if (finiteInfo.lemma === "sein" && tail.length > 1 && last === "worden") construction = "passivePerfect";
          else if (finiteInfo.lemma === "werden" && partFirst) construction = "passive";
          else if (finiteInfo.lemma === "werden" && finiteInfo.tense === "subjunctive") construction = "conditional";
          else if (finiteInfo.lemma === "werden") construction = "future";
          else if (isState && partFirst) construction = "statePassive";
          else if ((finiteInfo.lemma === "haben" || finiteInfo.lemma === "sein") && partFirst) {
            construction = finiteInfo.tense === "past" ? "pluperfect" : "perfect";
          }
          else if (DE_MODALS.has(finiteInfo.lemma)) construction = "modal";
        }
        notes.push({
          type: "bracket", words: [finite, tail[tail.length - 1]], finite, tail, construction,
          lemma: finiteInfo?.lemma || "", particle: construction === "separable" ? last : "",
        });
      }
    } else if (kind === "sub" || kind === "rel") {
      roles.set(start, "conj");
      if (kind === "rel" && DE_PREPOSITIONS[first]) roles.set(start + 1, "conj");
      // The finite verb closes the clause; participles/infinitives before it.
      let last = end;
      if (!isGermanVerbLike(words[last])) {
        notes.push({ type: kind === "sub" ? "subordinate" : "relative", words: [start, end], conj: start, verbs: [] });
        return;
      }
      const verbs = [last];
      for (let j = last - 1; j > start; j -= 1) {
        const lw = lower(words[j]);
        if (!isCapitalized(words[j]) && (DE_PARTICIPLE.test(lw) || DE_INFINITIVE.test(lw) || lw === "worden") && !DE_FUNCTION_WORDS.has(lw)) {
          verbs.unshift(j);
        } else {
          break;
        }
      }
      roles.set(last, "verb");
      verbs.slice(0, -1).forEach((j) => roles.set(j, "verb-end"));
      notes.push({ type: kind === "sub" ? "subordinate" : "relative", words: [start, end], conj: start, verbs });
    } else if (kind === "inf") {
      const zu = lower(words[end - 1]) === "zu" ? end - 1 : end;
      roles.set(end, "verb-end");
      if (zu !== end) roles.set(zu, "verb-end");
      notes.push({ type: "zuInfinitive", words: [start, end], verbs: zu === end ? [end] : [zu, end] });
    }
  });

  // Coordinators between clauses.
  words.forEach((word, i) => {
    if (DE_COORDINATORS.has(lower(word)) && !roles.has(i)) roles.set(i, "coord");
  });
  // Remaining noun phrases with a case.
  cases.forEach((codes, i) => {
    if (!roles.has(i)) roles.set(i, "np");
  });
  return { roles, cases, notes };
}

// ── English ────────────────────────────────────────────────────────────
function isEnglishParticiple(word) {
  const w = lower(word);
  return EN_IRREGULAR_PARTICIPLES.has(w) || (/^\p{L}{2,}ed$/u.test(w) && !EN_NOT_ED.has(w));
}

const isEnglishIngForm = (word) => /ing$/u.test(word) && !EN_NOT_ING.has(word);

function analyzeEnglish(tokens, words) {
  const roles = new Map();
  const notes = [];
  const clauses = splitAtClauseWords(splitClauses(tokens), (i) => {
    const w = lower(words[i]);
    const next = lower(words[i + 1] || "");
    if (EN_RELATIVES.has(w)) return true;
    if (w === "that") return EN_AUX.has(next) || EN_SUBJECT_PRONOUNS.has(next) || ["the", "a", "an"].includes(next);
    return EN_SUBORDINATORS.has(w) && w !== "as" && w !== "since" && w !== "after" && w !== "before" && w !== "until";
  });
  words.forEach((word, i) => {
    const w = lower(word);
    if (EN_PREPOSITIONS.has(w)) roles.set(i, "prep");
    if (EN_COORDINATORS.has(w)) roles.set(i, "coord");
  });
  clauses.forEach((clause, clauseIndex) => {
    const start = clause[0];
    const end = clause[clause.length - 1];
    const first = lower(words[start]);
    const isRelative = EN_RELATIVES.has(first) || (first === "that" && clauseIndex > 0 && EN_AUX.has(lower(words[start + 1] || "")));
    const isSub = !isRelative && EN_SUBORDINATORS.has(first);
    if (isRelative || isSub) {
      roles.set(start, "conj");
      notes.push({ type: isRelative ? "relative" : "subordinate", words: [start, end], conj: start });
    }
    // Verb groups: auxiliary (+ not / adverb) + participle / -ing / base.
    for (const i of clause) {
      const w = lower(words[i]);
      const aux = EN_AUX.get(w);
      if (!aux || roles.get(i) === "verb" || roles.get(i) === "verb-end") continue;
      let j = i + 1;
      while (j <= end && (EN_BETWEEN.has(lower(words[j])) || (/ly$/u.test(lower(words[j])) && !EN_LY_VERBS.has(lower(words[j]))))) {
        j += 1;
      }
      const chain = [];
      for (let k = i + 1; k < j; k += 1) {
        if (["been", "be", "being", "have"].includes(lower(words[k]))) chain.push(k);
      }
      const main = j <= end ? lower(words[j]) : "";
      let construction = null;
      const hasBeen = chain.some((k) => ["been", "be", "being"].includes(lower(words[k])));
      if (main && isEnglishParticiple(main) && (aux.lemma === "be" || hasBeen)) construction = "passive";
      else if (main && isEnglishIngForm(main) && (aux.lemma === "be" || hasBeen)) construction = "progressive";
      else if (main && isEnglishParticiple(main) && aux.lemma === "have") construction = "perfect";
      else if (aux.lemma === "have" && hasBeen) {
        // "has been a …": the participle is "been" itself.
        construction = "perfect";
        j = chain[chain.length - 1];
      } else if (aux.lemma === "will" && /^\p{L}+$/u.test(main)
        && !EN_NOT_A_VERB.has(main) && !EN_PREPOSITIONS.has(main) && !EN_COORDINATORS.has(main)) construction = "modal";
      roles.set(i, "verb");
      chain.forEach((k) => roles.set(k, "verb-end"));
      if (construction && j <= end) {
        roles.set(j, "verb-end");
        notes.push({ type: "verbGroup", words: [i, j], construction, aux: i, main: j });
      } else if (aux.lemma === "be" && !construction) {
        notes.push({ type: "copula", words: [i, i] });
      }
      // Subject: the words before the verb in a plain clause.
      if (!isSub && !isRelative && !EN_PREPOSITIONS.has(first) && i > start && !clause.slice(0, clause.indexOf(i)).some((k) => roles.get(k) === "verb")) {
        let from = start;
        if (EN_COORDINATORS.has(first)) from += 1;
        if (i - from <= 8 && i > from) {
          for (let k = from; k < i; k += 1) if (!roles.has(k) || roles.get(k) === "prep") roles.set(k, roles.get(k) === "prep" ? "prep" : "subject");
          notes.push({ type: "subject", words: [from, i - 1] });
        }
      }
    }
  });
  return { roles, cases: new Map(), notes };
}

// ── Croatian ───────────────────────────────────────────────────────────
function analyzeCroatian(tokens, words) {
  const roles = new Map();
  const notes = [];
  const clauses = splitAtClauseWords(splitClauses(tokens), (i) => {
    const w = lower(words[i]);
    return HR_SUBORDINATORS.has(w) || HR_RELATIVES.test(w) || ["a", "ali", "pa", "nego"].includes(w);
  });
  words.forEach((word, i) => {
    const w = lower(word);
    const following = lower(words[i + 1] || "");
    const isPreposition = HR_PREPOSITIONS[w] && following && !HR_NOT_AFTER_PREPOSITION.has(following)
      // "radi" is also "he works"; the genitive after it ends like this.
      && (w !== "radi" || /(?:a|e|i|og|eg|ih)$/u.test(following));
    if (isPreposition) {
      roles.set(i, "prep");
      roles.set(i + 1, roles.get(i + 1) || "np");
      notes.push({ type: "prepCase", words: [i, i + 1], prep: w, cases: HR_PREPOSITIONS[w] });
    }
    if (HR_COORDINATORS.has(w) && !roles.has(i)) roles.set(i, "coord");
  });
  clauses.forEach((clause, clauseIndex) => {
    const start = clause[0];
    const end = clause[clause.length - 1];
    const first = lower(words[start]);
    if (HR_RELATIVES.test(first) || (HR_PREPOSITIONS[first] && HR_RELATIVES.test(lower(words[start + 1] || "")))) {
      roles.set(start, "conj");
      notes.push({ type: "relative", words: [start, end], conj: start });
    } else if (HR_SUBORDINATORS.has(first)) {
      roles.set(start, "conj");
      notes.push({ type: "subordinate", words: [start, end], conj: start });
    }
    for (const i of clause) {
      const w = lower(words[i]);
      const isAux = Object.hasOwn(HR_CLITIC_AUX, w);
      const isFuture = HR_FUTURE_AUX.has(w);
      const isConditional = HR_CONDITIONAL_AUX.has(w) && words[i] !== "BiH";
      if (!isAux && !isFuture && !isConditional) {
        // Between two words "te" means "and"; the pronoun leans on a verb.
        const isAnd = w === "te" && i < end && !HR_SUBORDINATORS.has(lower(words[i - 1] || "")) && lower(words[i - 1] || "") !== "ne";
        if (HR_PRONOUN_CLITICS.has(w) && i > start && !isAnd) {
          roles.set(i, "clitic");
        }
        continue;
      }
      roles.set(i, "verb");
      // The verb form that goes with it, anywhere in the clause.
      const partner = [...clause].sort((x, y) => Math.abs(x - i) - Math.abs(y - i)).find((k) => {
        const other = lower(words[k]);
        // Names keep their capital inside a sentence.
        if (k === i || (isCapitalized(words[k]) && k > 0) || HR_PREPOSITIONS[lower(words[k - 1] || "")]) return false;
        return isFuture
          ? HR_INFINITIVE.test(other) && !HR_NOT_INFINITIVE.test(other)
          : HR_L_PARTICIPLE.test(other) && !HR_PREPOSITIONS[other] && !HR_NOT_PARTICIPLE.has(other);
      });
      if (partner !== undefined) {
        roles.set(partner, "verb-end");
        const construction = isFuture ? "future" : isConditional ? "conditional" : "past";
        notes.push({ type: "verbGroup", words: [Math.min(i, partner), Math.max(i, partner)], construction, aux: i, main: partner });
      } else if (isAux && ["je", "su", "sam", "smo", "ste", "si", "nije", "nisu"].includes(w)) {
        notes.push({ type: "copula", words: [i, i] });
      }
      // Clitics sit in the second position of their clause.
      if (i > start && i - start <= 3 && !["nije", "nisu", "nisam", "nismo", "niste", "nisi", "neće", "neću"].includes(w)) {
        notes.push({ type: "clitic", words: [i, i] });
      }
    }
  });
  return { roles, cases: new Map(), notes };
}

// Analyse one sentence. `tokens` come from text.js tokenize(). Roles map a
// word index to: verb (finite), verb-end (rest of the verb group), subject,
// np (noun phrase with a case), prep, conj (starts a clause), coord, clitic.
export function analyzeSentence(tokens, language = "de") {
  const words = tokens.filter((token) => token.word).map((token) => token.text);
  if (!words.length) {
    return { words, roles: new Map(), cases: new Map(), notes: [] };
  }
  const result = language === "en"
    ? analyzeEnglish(tokens, words)
    : language === "hr"
      ? analyzeCroatian(tokens, words)
      : analyzeGerman(tokens, words);
  return { words, ...result };
}

// "erhalten" is an infinitive after "wird" and a participle after "hat".
function isParticipleHere(analysis, index) {
  return analysis.notes.some((note) => note.type === "bracket" && note.tail[0] === index
    && ["perfect", "pluperfect", "passive", "passivePerfect", "statePassive"].includes(note.construction));
}

// What a single word is, from the tables and its role in the sentence.
export function describeWord(analysis, index, language = "de") {
  const word = analysis.words[index] || "";
  const w = lower(word);
  const role = analysis.roles.get(index) || "";
  const info = { word, role, kind: "", codes: analysis.cases.get(index) || null };
  if (language === "de") {
    const finite = DE_FINITE.get(w);
    if (DE_CONTRACTIONS[w]) Object.assign(info, { kind: "contraction", prep: DE_CONTRACTIONS[w].prep, prepCases: DE_PREPOSITIONS[DE_CONTRACTIONS[w].prep], codes: DE_CONTRACTIONS[w].codes });
    else if (DE_PREPOSITIONS[w] && role === "prep") Object.assign(info, { kind: "preposition", prepCases: DE_PREPOSITIONS[w] });
    else if (role === "conj" && DE_SUBORDINATORS.has(w)) info.kind = "subordinator";
    else if (role === "conj") info.kind = "relative";
    else if (DE_COORDINATORS.has(w)) info.kind = "coordinator";
    else if (germanCodesFor(w) && index < analysis.words.length - 1) Object.assign(info, { kind: "article", codes: info.codes || germanCodesFor(w) });
    else if (finite) Object.assign(info, { kind: DE_MODALS.has(finite.lemma) ? "modal" : "auxiliary", lemma: finite.lemma, tense: finite.tense });
    else if (DE_PRONOUNS[w]) Object.assign(info, { kind: "pronoun", pronounCases: DE_PRONOUNS[w] });
    else if (/^\d/.test(w)) info.kind = "number";
    else if (role === "verb") info.kind = "finiteVerb";
    else if (role === "verb-end" && DE_SEPARABLE.has(w)) info.kind = "particle";
    else if (role === "verb-end" && (isGermanParticiple(w) || isParticipleHere(analysis, index))) info.kind = "participle";
    else if (role === "verb-end") info.kind = "infinitive";
    else if (isCapitalized(word) && index > 0) info.kind = "noun";
    else if (isCapitalized(word)) info.kind = "nounOrName";
  } else if (language === "en") {
    const aux = EN_AUX.get(w);
    if (aux) Object.assign(info, { kind: aux.lemma === "will" ? "modal" : "auxiliary", lemma: aux.lemma, tense: aux.tense });
    else if (role === "conj") info.kind = EN_RELATIVES.has(w) || w === "that" ? "relative" : "subordinator";
    else if (EN_PREPOSITIONS.has(w)) info.kind = "preposition";
    else if (EN_COORDINATORS.has(w)) info.kind = "coordinator";
    else if (["the", "a", "an"].includes(w)) info.kind = "article";
    else if (EN_SUBJECT_PRONOUNS.has(w)) info.kind = "pronoun";
    else if (/^\d/.test(w)) info.kind = "number";
    else if (role === "verb-end" && /ing$/.test(w)) info.kind = "ingForm";
    else if (role === "verb-end") info.kind = "participle";
  } else {
    if (HR_PREPOSITIONS[w] && role === "prep") Object.assign(info, { kind: "preposition", prepCases: HR_PREPOSITIONS[w] });
    else if (Object.hasOwn(HR_CLITIC_AUX, w)) Object.assign(info, { kind: "auxiliary", lemma: "biti" });
    else if (HR_FUTURE_AUX.has(w)) Object.assign(info, { kind: "auxiliary", lemma: "htjeti" });
    else if (HR_CONDITIONAL_AUX.has(w)) Object.assign(info, { kind: "auxiliary", lemma: "biti" });
    else if (role === "clitic") info.kind = "clitic";
    else if (role === "conj") info.kind = HR_RELATIVES.test(w) ? "relative" : "subordinator";
    else if (HR_COORDINATORS.has(w)) info.kind = "coordinator";
    else if (/^\d/.test(w)) info.kind = "number";
    else if (role === "verb-end" && HR_INFINITIVE.test(w)) info.kind = "infinitive";
    else if (role === "verb-end") info.kind = "lParticiple";
  }
  return info;
}

// Notes that touch a word range [from, to] (inclusive), most specific first.
export function notesForRange(analysis, from, to) {
  return analysis.notes.filter((note) => note.words[1] >= from && note.words[0] <= to);
}

// Long German nouns split into known parts ("Kaffee·bohnen"), using the
// learner's dictionary. Tries the longest known tail first, with linking
// -s-/-es-/-n-/-en-.
export function splitCompound(word, isKnownStem, minPart = 3) {
  const w = String(word);
  if (w.length < 8) {
    return null;
  }
  const lowerWord = w.toLowerCase();
  for (let cut = minPart; cut <= lowerWord.length - minPart; cut += 1) {
    const tail = lowerWord.slice(cut);
    if (!isKnownStem(tail)) continue;
    let head = lowerWord.slice(0, cut);
    for (const link of ["", "s", "es", "n", "en", "e"]) {
      if (link && !head.endsWith(link)) continue;
      const base = link ? head.slice(0, -link.length) : head;
      if (base.length >= minPart && isKnownStem(base)) {
        const headPart = w.slice(0, cut);
        return [headPart, w.slice(cut, cut + 1).toUpperCase() + w.slice(cut + 1)];
      }
    }
  }
  return null;
}
