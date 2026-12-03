// Vocabulary of the robot language.
//
// All words are compared in a normalized form: lower case, no diacritics.
// So "KDYŽ", "když" and "kdyz" are the same word.

export function normalize(text) {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

// Built-in commands that make the robot do something.
// key = normalized word, label = the word as shown to the player.
export const ACTIONS = {
  krok: { label: 'krok', desc: 'Robot udělá jeden krok dopředu.' },
  vlevo: { label: 'vlevo', desc: 'Robot se otočí doleva. Zůstane stát na místě.' },
  vpravo: { label: 'vpravo', desc: 'Robot se otočí doprava. Zůstane stát na místě.' },
  seber: { label: 'seber', desc: 'Robot sebere krystal z políčka, na kterém stojí.' },
  skoc: { label: 'skoč', desc: 'Robot přeskočí jedno políčko a dopadne na to další.' },
};

// A secret command. It works in every level and changes nothing: the robot dances.
// The game tells the player about it only at the very end.
export const SECRET_ACTIONS = {
  tancuj: { label: 'tancuj', desc: 'Robot si zatancuje.' },
};

// Words that build the structure of a program.
export const KEYWORDS = {
  opakuj: { label: 'opakuj', desc: 'Zopakuje příkazy tolikrát, kolik řekneš.' },
  dokud: { label: 'dokud', desc: 'Opakuje příkazy, dokud platí podmínka.' },
  kdyz: { label: 'když', desc: 'Udělá příkazy, jen když platí podmínka.' },
  jinak: { label: 'jinak', desc: 'Co se má stát, když podmínka neplatí.' },
  konec: { label: 'konec', desc: 'Ukončí blok příkazů.' },
  prikaz: { label: 'příkaz', desc: 'Naučí robota nový příkaz.' },
  je: { label: 'je', desc: 'Podmínka platí.' },
  neni: { label: 'není', desc: 'Podmínka neplatí.' },
  krat: { label: 'krát', desc: 'Nepovinné slovo za číslem u opakuj.' },
};

// Things the robot can check. They are used after "když" and "dokud".
export const SENSORS = {
  zed: { label: 'zeď', desc: 'Před robotem je zeď nebo jiná překážka.' },
  volno: { label: 'volno', desc: 'Před robotem je volná cesta. Není tam zeď ani díra.' },
  dira: { label: 'díra', desc: 'Před robotem chybí políčko.' },
  krystal: { label: 'krystal', desc: 'Robot stojí na krystalu.' },
  cil: { label: 'cíl', desc: 'Robot stojí v cíli.' },
  cervena: { label: 'červená', desc: 'Robot stojí na červeném políčku.' },
  modra: { label: 'modrá', desc: 'Robot stojí na modrém políčku.' },
  zelena: { label: 'zelená', desc: 'Robot stojí na zeleném políčku.' },
  zluta: { label: 'žlutá', desc: 'Robot stojí na žlutém políčku.' },
};

// Words from the old Czech Karel. They work the same as the new words.
export const ALIASES = {
  'vlevo-vbok': 'vlevo',
  'vpravo-vbok': 'vpravo',
  zvedni: 'seber',
};

// Words kids often try. They do not work, but we can say what to write instead.
export const SYNONYMS = {
  doleva: 'vlevo', vlevy: 'vlevo', leva: 'vlevo', left: 'vlevo',
  doprava: 'vpravo', pravy: 'vpravo', prava: 'vpravo', right: 'vpravo',
  dopredu: 'krok', rovne: 'krok', jdi: 'krok', bez: 'krok', krokuj: 'krok', kroky: 'krok', krokni: 'krok',
  step: 'krok', move: 'krok', vpred: 'krok', chod: 'krok',
  vezmi: 'seber', zdvihni: 'seber', sebrat: 'seber', seberi: 'seber', pick: 'seber', vem: 'seber',
  skok: 'skoc', skakej: 'skoc', preskoc: 'skoc', jump: 'skoc', hop: 'skoc',
  opakovat: 'opakuj', zopakuj: 'opakuj', repeat: 'opakuj', opak: 'opakuj',
  pokud: 'kdyz', jestli: 'kdyz', jestlize: 'kdyz', if: 'kdyz', kdy: 'kdyz',
  else: 'jinak', jinac: 'jinak',
  while: 'dokud', zatimco: 'dokud', pokavad: 'dokud',
  end: 'konec', stop: 'konec', konci: 'konec',
  funkce: 'prikaz', definuj: 'prikaz', nauc: 'prikaz', novy: 'prikaz',
  stena: 'zed', prekazka: 'zed', zdi: 'zed',
  volna: 'volno', volny: 'volno',
  jama: 'dira', propast: 'dira', mezera: 'dira',
  krystaly: 'krystal', diamant: 'krystal',
  portal: 'cil', cile: 'cil',
  cerveny: 'cervena', cervene: 'cervena', modry: 'modra', modre: 'modra',
  zeleny: 'zelena', zelene: 'zelena', zluty: 'zluta', zlute: 'zluta',
  nejni: 'neni', ne: 'neni', not: 'neni',
};

export function isAction(norm) { return Object.hasOwn(ACTIONS, norm) || Object.hasOwn(SECRET_ACTIONS, norm); }
export function isSecretAction(norm) { return Object.hasOwn(SECRET_ACTIONS, norm); }
export function isKeyword(norm) { return Object.hasOwn(KEYWORDS, norm); }
export function isSensor(norm) { return Object.hasOwn(SENSORS, norm); }

// The word as the player should see it (with diacritics).
export function labelOf(norm) {
  return (ACTIONS[norm] || SECRET_ACTIONS[norm] || KEYWORDS[norm] || SENSORS[norm])?.label ?? norm;
}

// Edit distance between two short strings (Levenshtein).
export function distance(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prevPrev = null;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      // Two swapped letters count as one mistake ("kork" -> "krok").
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        cur[j] = Math.min(cur[j], prevPrev[j - 2] + 1);
      }
    }
    prevPrev = prev;
    prev = cur;
  }
  return prev[n];
}

// Find the closest known word to a misspelled one. Returns a normalized word or null.
export function suggest(norm, candidates) {
  if (Object.hasOwn(SYNONYMS, norm) && candidates.includes(SYNONYMS[norm])) return SYNONYMS[norm];
  let best = null, bestD = Infinity;
  for (const c of candidates) {
    const d = distance(norm, c);
    if (d < bestD) { best = c; bestD = d; }
  }
  const limit = norm.length <= 3 ? 1 : 2;
  return bestD <= limit ? best : null;
}
