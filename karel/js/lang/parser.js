// Parser: turns the list of tokens into a tree (AST) that the interpreter can run.
//
// Grammar (words are compared without diacritics and without case):
//
//   program    = { statement | definition }
//   definition = "příkaz" NAME block "konec"                 (only at the top level)
//   statement  = COMMAND                                      (krok, vlevo, vpravo, seber, skoč, and the secret tancuj)
//              | NAME                                         (a command the player defined)
//              | "opakuj" NUMBER ["krát"] block "konec"
//              | "dokud" condition block "konec"
//              | "když" condition block ["jinak" block] "konec"
//   condition  = ["je" | "není"] SENSOR                       (zeď, volno, díra, krystal, cíl, colors)
//   block      = { statement }
//
// Every error is a KarelError with a Czech message and a position.

import { tokenize } from './lexer.js';
import { KarelError, q } from './errors.js';
import { ALIASES, SENSORS, isAction, isKeyword, isSecretAction, isSensor, labelOf, normalize, suggest } from './words.js';

export const MAX_REPEAT = 999;

/**
 * @param {string} source  program text
 * @param {{actions?: string[], constructs?: string[]}} options
 *   actions = built-in commands allowed in this level (all when missing)
 *   constructs = language constructs allowed in this level (opakuj, dokud, kdyz, prikaz; all when missing)
 * @returns {{program: object|null, error: KarelError|null}}
 */
export function parse(source, options = {}) {
  try {
    const allowed = options.actions ? new Set(options.actions.map(normalize)) : null;
    const allowedConstructs = options.constructs ? new Set(options.constructs.map(normalize)) : null;
    return { program: new Parser(tokenize(source), allowed, allowedConstructs).program(), error: null };
  } catch (e) {
    if (e instanceof KarelError) return { program: null, error: e };
    throw e;
  }
}

const isReserved = (norm) => isAction(norm) || isKeyword(norm) || isSensor(norm) || Object.hasOwn(ALIASES, norm);
const isWord = (tok, norm) => tok?.type === 'word' && tok.norm === norm;
const node = (type, tok, props) => ({ type, line: tok.line, col: tok.col, endCol: tok.endCol, ...props });

const SENSOR_LIST = Object.values(SENSORS).slice(0, 5).map((s) => s.label).join(', ') + ' a barvy';

class Parser {
  constructor(tokens, allowedActions, allowedConstructs) {
    this.toks = tokens;
    this.i = 0;
    this.allowed = allowedActions;
    this.allowedConstructs = allowedConstructs;
    this.defs = new Map();   // normalized name -> definition node
    this.count = 0;          // number of commands in the program (used for the star limit)
    // Names of all commands the player defines. Collected first, so a command
    // can be used above its definition.
    this.defNames = new Map();
    for (let i = 0; i + 1 < tokens.length; i++) {
      const name = tokens[i + 1];
      if (isWord(tokens[i], 'prikaz') && name.type === 'word' && name.line === tokens[i].line
        && !isReserved(name.norm) && !this.defNames.has(name.norm)) {
        this.defNames.set(name.norm, name.text);
      }
    }
  }

  peek() { return this.toks[this.i] ?? null; }
  next() { return this.toks[this.i++] ?? null; }

  program() {
    const body = [];
    for (let t = this.peek(); t; t = this.peek()) {
      if (isWord(t, 'prikaz')) { this.definition(); continue; }
      if (isWord(t, 'konec')) {
        throw new KarelError(`Tohle ${q(t.text)} je navíc. Nic tu nekončí.`, t,
          { code: 'extra-end', tip: 'Smaž ho. Slovo `konec` patří jen za blok `opakuj`, `dokud`, `když` nebo `příkaz`.' });
      }
      if (isWord(t, 'jinak')) throw this.strayElse(t);
      body.push(this.statement());
    }
    return { type: 'program', body, defs: this.defs, count: this.count };
  }

  // Reads statements until one of the closing words. Returns the statements and the closing token.
  block(opener, closers) {
    const body = [];
    for (;;) {
      const t = this.peek();
      if (!t) {
        throw new KarelError(`Tady začíná ${q(opener.text)}, ale chybí mu ${q('konec')}.`, opener,
          { code: 'missing-end', tip: 'Napiš slovo `konec` tam, kde má blok skončit.' });
      }
      if (t.type === 'word' && closers.includes(t.norm)) { this.next(); return { body, close: t }; }
      if (isWord(t, 'jinak')) {
        if (opener.norm === 'jinak') {
          throw new KarelError(`V jednom ${q('když')} může být ${q('jinak')} jen jednou.`, t, { code: 'second-else' });
        }
        throw this.strayElse(t);
      }
      if (isWord(t, 'prikaz')) {
        throw new KarelError(`Nový příkaz nemůže začínat uvnitř bloku ${q(opener.text)} z řádku ${opener.line}.`, t,
          { code: 'nested-def', tip: 'Nechybí před ním `konec`? Nový příkaz musí stát samostatně.' });
      }
      body.push(this.statement());
    }
  }

  statement() {
    const t = this.next();
    if (t.type === 'number') {
      throw new KarelError(`Číslo ${t.text} tu nedává smysl.`, t,
        { code: 'number', tip: `Čísla patří jen za slovo \`opakuj\`. Třeba \`opakuj ${Math.min(Math.max(t.value, 2), 9)}\`.` });
    }
    const name = ALIASES[t.norm] ?? t.norm;
    if (isAction(name)) {
      if (this.allowed && !this.allowed.has(name) && !isSecretAction(name)) {
        throw new KarelError(`Příkaz ${q(labelOf(name))} robot v téhle úrovni neumí.`, t,
          { code: 'not-allowed', tip: 'Podívej se do seznamu „Robot umí“.' });
      }
      this.count++;
      return node('cmd', t, { name });
    }
    switch (name) {
      case 'opakuj': return this.repeat(t);
      case 'dokud': return this.whileLoop(t);
      case 'kdyz': return this.ifStatement(t);
      case 'je':
      case 'neni':
        throw new KarelError(`${q(t.text)} tu nemůže stát samo.`, t,
          { code: 'stray-word', tip: 'Patří za `když` nebo `dokud`. Třeba `dokud není zeď`.' });
      case 'krat':
        throw new KarelError(`${q(t.text)} tu nemůže stát samo.`, t,
          { code: 'stray-word', tip: 'Patří za číslo u `opakuj`. Třeba `opakuj 3 krát`.' });
      default:
    }
    if (isSensor(name)) {
      throw new KarelError(`${q(t.text)} není příkaz, ale podmínka.`, t,
        { code: 'sensor-as-command', tip: `Patří za \`když\` nebo \`dokud\`. Třeba \`když je ${labelOf(name)}\`.` });
    }
    if (this.defNames.has(name)) {
      this.count++;
      return node('call', t, { name, label: this.defNames.get(name) });
    }
    throw this.unknownWord(t);
  }

  repeat(t) {
    if (this.allowedConstructs && !this.allowedConstructs.has('opakuj')) {
      throw new KarelError(`Slovo ${q(t.text)} robot ještě neovládá.`, t,
        { code: 'construct-not-allowed', tip: 'Podívej se do seznamu „Robot umí".' });
    }
    const n = this.peek();
    if (n?.type !== 'number') {
      throw new KarelError(`Za ${q(t.text)} napiš číslo, kolikrát se má opakovat.`, t,
        { code: 'missing-count', tip: 'Třeba `opakuj 3`.' });
    }
    if (n.value < 1 || n.value > MAX_REPEAT) {
      throw new KarelError(`${q('opakuj')} umí jen čísla od 1 do ${MAX_REPEAT}.`, n, { code: 'bad-count' });
    }
    this.next();
    // Optional "krát" (or "x") after the number: "opakuj 3 krát", "opakuj 3x".
    const k = this.peek();
    if (k?.type === 'word' && k.line === n.line && (k.norm === 'krat' || (k.norm === 'x' && !this.defNames.has('x')))) this.next();
    this.count++;
    const { body, close } = this.block(t, ['konec']);
    return node('repeat', t, { count: n.value, body, endLine: close.line });
  }

  whileLoop(t) {
    if (this.allowedConstructs && !this.allowedConstructs.has('dokud')) {
      throw new KarelError(`Slovo ${q(t.text)} robot ještě neovládá.`, t,
        { code: 'construct-not-allowed', tip: 'Podívej se do seznamu „Robot umí".' });
    }
    const cond = this.condition(t);
    this.count++;
    const { body, close } = this.block(t, ['konec']);
    return node('while', t, { cond, body, endLine: close.line });
  }

  ifStatement(t) {
    if (this.allowedConstructs && !this.allowedConstructs.has('kdyz')) {
      throw new KarelError(`Slovo ${q(t.text)} robot ještě neovládá.`, t,
        { code: 'construct-not-allowed', tip: 'Podívej se do seznamu „Robot umí".' });
    }
    const cond = this.condition(t);
    this.count++;
    const first = this.block(t, ['konec', 'jinak']);
    if (first.close.norm !== 'jinak') {
      return node('if', t, { cond, then: first.body, else: null, elseLine: null, endLine: first.close.line });
    }
    const second = this.block(first.close, ['konec']);
    return node('if', t, { cond, then: first.body, else: second.body, elseLine: first.close.line, endLine: second.close.line });
  }

  condition(opener) {
    const example = opener.norm === 'kdyz' ? 'když je krystal' : 'dokud není zeď';
    const missing = () => new KarelError(`Za ${q(opener.text)} napiš podmínku.`, opener,
      { code: 'missing-cond', tip: `Třeba \`${example}\`.` });
    const first = this.peek();
    if (first?.type !== 'word') throw missing();
    let neg = false;
    let t = first;
    if (t.norm === 'je' || t.norm === 'neni') {
      neg = t.norm === 'neni';
      this.next();
      const s = this.peek();
      if (s?.type !== 'word' || (s.line !== t.line && !isSensor(s.norm))) {
        throw new KarelError(`Za ${q(t.text)} napiš, co má robot zjistit.`, t,
          { code: 'missing-sensor', tip: `Třeba \`${example}\`.` });
      }
      t = s;
    }
    if (!isSensor(t.norm)) {
      const plain = ALIASES[t.norm] ?? t.norm;
      if (t === first && (isAction(plain) || isKeyword(plain) || this.defNames.has(plain))) throw missing();
      const guess = suggest(t.norm, Object.keys(SENSORS));
      throw new KarelError(`${q(t.text)} robot zjistit neumí.`, t,
        { code: 'unknown-sensor', tip: guess ? `Nemyslel jsi ${q(labelOf(guess))}?` : `Umí zjistit: ${SENSOR_LIST}.` });
    }
    this.next();
    return { neg, sensor: t.norm, line: first.line, col: first.col, endCol: t.endCol };
  }

  definition() {
    const t = this.next();
    if (this.allowedConstructs && !this.allowedConstructs.has('prikaz')) {
      throw new KarelError(`Slovo ${q(t.text)} robot ještě neovládá.`, t,
        { code: 'construct-not-allowed', tip: 'Podívej se do seznamu „Robot umí".' });
    }
    const n = this.peek();
    if (n?.type !== 'word' || n.line !== t.line) {
      throw new KarelError(`Za ${q(t.text)} napiš jméno nového příkazu.`, t,
        { code: 'missing-name', tip: 'Třeba `příkaz otočka`.' });
    }
    if (isReserved(n.norm)) {
      throw new KarelError(`Slovo ${q(n.text)} už robot zná. Vymysli pro nový příkaz jiné jméno.`, n,
        { code: 'reserved-name', tip: 'Třeba `příkaz otočka`.' });
    }
    if (this.defs.has(n.norm)) {
      throw new KarelError(`Příkaz ${q(n.text)} už robota učíš na řádku ${this.defs.get(n.norm).line}.`, n,
        { code: 'duplicate-def', tip: 'Každý nový příkaz musí mít jiné jméno.' });
    }
    this.next();
    this.count++;
    const def = { type: 'def', name: n.norm, label: n.text, line: t.line, col: t.col, endCol: n.endCol, body: [], endLine: t.line };
    this.defs.set(n.norm, def);
    const { body, close } = this.block(t, ['konec']);
    def.body = body;
    def.endLine = close.line;
  }

  strayElse(t) {
    return new KarelError(`${q(t.text)} tu nemůže stát. Patří jen dovnitř ${q('když')}.`, t,
      { code: 'stray-else', tip: 'Správně je to takhle: `když` … `jinak` … `konec`' });
  }

  unknownWord(t) {
    const actions = this.allowed ? [...this.allowed] : ['krok', 'vlevo', 'vpravo', 'seber', 'skoc'];
    const candidates = [...actions, 'opakuj', 'dokud', 'kdyz', 'jinak', 'konec', 'prikaz', ...this.defNames.keys()];
    const guess = suggest(t.norm, candidates);
    if (guess) {
      const shown = this.defNames.get(guess) ?? labelOf(guess);
      return new KarelError(`Slovo ${q(t.text)} neznám. Nemyslel jsi ${q(shown)}?`, t, { code: 'unknown-word', guess: shown });
    }
    return new KarelError(`Slovo ${q(t.text)} neznám.`, t,
      { code: 'unknown-word', tip: 'Podívej se do seznamu „Robot umí“, jaká slova můžeš použít.' });
  }
}
