// Tests of the language: lexer, parser, interpreter and syntax highlighting.
// Run with: npm test   (or: node --test tests/*.test.js)

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tokenize } from '../js/lang/lexer.js';
import { parse } from '../js/lang/parser.js';
import { execute } from '../js/lang/interpreter.js';
import { normalize, suggest, distance } from '../js/lang/words.js';
import { KarelError } from '../js/lang/errors.js';
import { collectDefs, highlight, highlightLine, richText } from '../js/lang/highlight.js';

// Runs a program against a fake world. Returns the list of actions.
// `senses` maps a sensor name to a function of the number of actions done so far.
function run(source, senses = {}, maxEvents = 10000) {
  const { program, error } = parse(source);
  assert.equal(error, null, error?.message);
  const actions = [];
  const env = {
    sense: (name) => Boolean(senses[name]?.(actions.length)),
    stateKey: () => String(actions.length),
  };
  let n = 0;
  for (const event of execute(program, env)) {
    if (event.type === 'action') actions.push(event.name);
    if (++n > maxEvents) throw new Error('too many events');
  }
  return actions;
}

function errorOf(source, options) {
  const { program, error } = parse(source, options);
  assert.equal(program, null, 'the program should not parse');
  assert.ok(error instanceof KarelError);
  return error;
}

test('normalize removes diacritics and case', () => {
  assert.equal(normalize('KDYŽ'), 'kdyz');
  assert.equal(normalize('Příkaz'), 'prikaz');
  assert.equal(normalize('zeď'), 'zed');
  assert.equal(normalize('skoč'), 'skoc');
  assert.equal(normalize('žlutá'), 'zluta');
  assert.equal(normalize('ČÍL ů ě ň ť'), 'cil u e n t');
});

test('distance and suggest', () => {
  assert.equal(distance('krok', 'krok'), 0);
  assert.equal(distance('krk', 'krok'), 1);
  assert.equal(distance('kork', 'krok'), 1);
  assert.equal(suggest('krk', ['krok', 'vlevo']), 'krok');
  assert.equal(suggest('vlvo', ['krok', 'vlevo', 'vpravo']), 'vlevo');
  assert.equal(suggest('doleva', ['krok', 'vlevo', 'vpravo']), 'vlevo');
  assert.equal(suggest('abcdef', ['krok', 'vlevo']), null);
});

test('lexer: words, numbers, comments and positions', () => {
  const toks = tokenize('krok  vlevo # komentář\n  opakuj 4 // dál\nčelem-vzad');
  assert.deepEqual(toks.map((t) => t.text), ['krok', 'vlevo', 'opakuj', '4', 'čelem-vzad']);
  assert.deepEqual(toks.map((t) => t.line), [1, 1, 2, 2, 3]);
  assert.equal(toks[2].col, 2);
  assert.equal(toks[2].endCol, 8);
  assert.equal(toks[3].type, 'number');
  assert.equal(toks[3].value, 4);
  assert.equal(toks[4].norm, 'celem-vzad');
});

test('lexer: "4-krát" and "4krát" split into number and word', () => {
  assert.deepEqual(tokenize('opakuj 4-krát').map((t) => t.text), ['opakuj', '4', 'krát']);
  assert.deepEqual(tokenize('opakuj 4krát').map((t) => t.text), ['opakuj', '4', 'krát']);
});

test('lexer: a foreign character is an error with advice', () => {
  assert.throws(() => tokenize('krok();'), (e) => e instanceof KarelError && e.line === 1 && e.col === 4 && /Závorky/.test(e.tip));
  assert.throws(() => tokenize('krok\nvlevo;'), (e) => e.line === 2 && /Středník/.test(e.tip));
  assert.throws(() => tokenize('krok {'), (e) => /konec/.test(e.tip));
});

test('simple sequence', () => {
  assert.deepEqual(run('krok\nkrok\nvlevo\nvpravo\nseber\nskoč'), ['krok', 'krok', 'vlevo', 'vpravo', 'seber', 'skoc']);
});

test('several commands on one line, upper case, no diacritics', () => {
  assert.deepEqual(run('KROK Krok vlevo SKOC skoč'), ['krok', 'krok', 'vlevo', 'skoc', 'skoc']);
});

test('old Karel words work as aliases', () => {
  assert.deepEqual(run('VLEVO-VBOK vpravo-vbok zvedni'), ['vlevo', 'vpravo', 'seber']);
});

test('opakuj', () => {
  assert.deepEqual(run('opakuj 3\n  krok\nkonec'), ['krok', 'krok', 'krok']);
  assert.deepEqual(run('opakuj 2 krát\n krok vlevo\nkonec'), ['krok', 'vlevo', 'krok', 'vlevo']);
  assert.deepEqual(run('opakuj 2x krok konec'), ['krok', 'krok']);
  assert.deepEqual(run('OPAKUJ 2-KRÁT krok KONEC'), ['krok', 'krok']);
});

test('nested opakuj', () => {
  assert.deepEqual(run('opakuj 2\n opakuj 2\n  krok\n konec\n vlevo\nkonec'), ['krok', 'krok', 'vlevo', 'krok', 'krok', 'vlevo']);
});

test('dokud with je / není / bare sensor', () => {
  const wallAfter3 = { zed: (n) => n >= 3 };
  assert.deepEqual(run('dokud není zeď\n krok\nkonec', wallAfter3), ['krok', 'krok', 'krok']);
  assert.deepEqual(run('dokud neni zed krok konec', wallAfter3), ['krok', 'krok', 'krok']);
  const crystals2 = { krystal: (n) => n < 2 };
  assert.deepEqual(run('dokud je krystal seber konec', crystals2), ['seber', 'seber']);
  assert.deepEqual(run('dokud krystal seber konec', crystals2), ['seber', 'seber']);
});

test('když and jinak', () => {
  assert.deepEqual(run('když je krystal\n seber\nkonec\nkrok', { krystal: () => true }), ['seber', 'krok']);
  assert.deepEqual(run('když je krystal\n seber\nkonec\nkrok', { krystal: () => false }), ['krok']);
  const src = 'když je díra\n skoč\njinak\n krok\nkonec';
  assert.deepEqual(run(src, { dira: () => true }), ['skoc']);
  assert.deepEqual(run(src, { dira: () => false }), ['krok']);
  assert.deepEqual(run('když není volno vlevo jinak krok konec', { volno: () => false }), ['vlevo']);
});

test('all sensors are accepted', () => {
  for (const s of ['zeď', 'volno', 'díra', 'krystal', 'cíl', 'červená', 'modrá', 'zelená', 'žlutá', 'cervena', 'zluta']) {
    assert.deepEqual(run(`když je ${s} krok konec`, { [normalize(s)]: () => true }), ['krok'], s);
  }
});

test('příkaz: definition, call, call before definition, diacritics in the name', () => {
  assert.deepEqual(run('příkaz otočka\n vlevo\n vlevo\nkonec\notočka\nkrok\notocka'), ['vlevo', 'vlevo', 'krok', 'vlevo', 'vlevo']);
  assert.deepEqual(run('dvakrát\npříkaz dvakrát\n krok krok\nkonec'), ['krok', 'krok']);
  assert.deepEqual(run('prikaz a krok konec\nprikaz b a a konec\nb'), ['krok', 'krok']);
  assert.deepEqual(run('příkaz čelem-vzad vlevo vlevo konec ČELEM-VZAD'), ['vlevo', 'vlevo']);
});

test('recursion that ends', () => {
  const src = 'příkaz ke-zdi\n když není zeď\n  krok\n  ke-zdi\n konec\nkonec\nke-zdi';
  assert.deepEqual(run(src, { zed: (n) => n >= 4 }), ['krok', 'krok', 'krok', 'krok']);
});

test('command count', () => {
  const count = (src) => parse(src).program.count;
  assert.equal(count('krok krok krok'), 3);
  assert.equal(count('opakuj 4\n krok\n vlevo\nkonec'), 3);
  assert.equal(count('dokud není zeď krok konec'), 2);
  assert.equal(count('když je díra skoč jinak krok konec'), 3);
  assert.equal(count('příkaz o vlevo vlevo konec o o'), 5);
  assert.equal(count('# jen poznámka\n'), 0);
});

test('nodes keep their line numbers', () => {
  const { program } = parse('krok\n\nopakuj 2\n  vlevo\nkonec');
  assert.equal(program.body[0].line, 1);
  assert.equal(program.body[1].line, 3);
  assert.equal(program.body[1].body[0].line, 4);
  assert.equal(program.body[1].endLine, 5);
});

test('error: unknown word with a suggestion', () => {
  const e = errorOf('krok\nkrk');
  assert.equal(e.line, 2);
  assert.equal(e.code, 'unknown-word');
  assert.match(e.message, /„krk“/);
  assert.match(e.message, /„krok“/);
  assert.equal(e.guess, 'krok');
  assert.match(errorOf('doleva').message, /„vlevo“/);
  assert.match(errorOf('opakj 3 krok konec').message, /„opakuj“/);
  assert.match(errorOf('skoc2').message, /„skoč“/);
});

test('error: unknown word suggests a command defined by the player', () => {
  const e = errorOf('příkaz otočka vlevo vlevo konec\notoka');
  assert.match(e.message, /„otočka“/);
});

test('error: unknown word without a suggestion', () => {
  const e = errorOf('abrakadabra');
  assert.equal(e.code, 'unknown-word');
  assert.ok(e.tip);
});

test('error: missing konec points at the block start', () => {
  const e = errorOf('krok\nopakuj 3\n  krok');
  assert.equal(e.code, 'missing-end');
  assert.equal(e.line, 2);
  const e2 = errorOf('opakuj 2\n dokud není zeď\n  krok\nkonec');
  assert.equal(e2.code, 'missing-end');
  assert.equal(e2.line, 1);
});

test('error: extra konec', () => {
  const e = errorOf('krok\nkonec');
  assert.equal(e.code, 'extra-end');
  assert.equal(e.line, 2);
});

test('error: opakuj without a number or with a bad number', () => {
  assert.equal(errorOf('opakuj\n krok\nkonec').code, 'missing-count');
  assert.equal(errorOf('opakuj krok konec').code, 'missing-count');
  assert.equal(errorOf('opakuj 0 krok konec').code, 'bad-count');
  assert.equal(errorOf('opakuj 1000 krok konec').code, 'bad-count');
});

test('error: conditions', () => {
  assert.equal(errorOf('dokud\n krok\nkonec').code, 'missing-cond');
  assert.equal(errorOf('když krok konec').code, 'missing-cond');
  assert.equal(errorOf('dokud není\n krok\nkonec').code, 'missing-sensor');
  const e = errorOf('dokud není zet\n krok\nkonec');
  assert.equal(e.code, 'unknown-sensor');
  assert.match(e.tip, /„zeď“/);
  assert.equal(errorOf('když je stěna krok konec').code, 'unknown-sensor');
});

test('error: words in a wrong place', () => {
  assert.equal(errorOf('jinak').code, 'stray-else');
  assert.equal(errorOf('opakuj 2 krok jinak krok konec').code, 'stray-else');
  assert.equal(errorOf('když je zeď krok jinak vlevo jinak vpravo konec').code, 'second-else');
  assert.equal(errorOf('zeď').code, 'sensor-as-command');
  assert.equal(errorOf('je zeď').code, 'stray-word');
  assert.equal(errorOf('krát').code, 'stray-word');
  assert.equal(errorOf('krok 3').code, 'number');
});

test('error: příkaz', () => {
  assert.equal(errorOf('příkaz\n krok\nkonec').code, 'missing-name');
  assert.equal(errorOf('příkaz krok\n vlevo\nkonec').code, 'reserved-name');
  assert.equal(errorOf('příkaz zeď\n vlevo\nkonec').code, 'reserved-name');
  assert.equal(errorOf('příkaz a krok konec\npříkaz a vlevo konec').code, 'duplicate-def');
  const e = errorOf('opakuj 2\n krok\npříkaz a\n vlevo\nkonec');
  assert.equal(e.code, 'nested-def');
  assert.equal(e.line, 3);
  assert.equal(errorOf('příkaz a\n krok').code, 'missing-end');
});

test('error: command that the level does not allow', () => {
  const e = errorOf('krok\nskoč', { actions: ['krok', 'vlevo'] });
  assert.equal(e.code, 'not-allowed');
  assert.equal(e.line, 2);
  assert.equal(parse('krok\nvlevo', { actions: ['krok', 'vlevo'] }).error, null);
});

test('endless dokud loop is found', () => {
  const { program } = parse('dokud není zeď\nkonec');
  const gen = execute(program, { sense: () => false, stateKey: () => 'same' });
  assert.throws(() => { for (const _ of gen) { /* run */ } }, (e) => e instanceof KarelError && e.code === 'infinite' && e.line === 1);
});

test('endless loop with actions is found when the world state repeats', () => {
  const { program } = parse('dokud není zeď\n vlevo\nkonec');
  let turns = 0;
  const gen = execute(program, { sense: () => false, stateKey: () => String(turns % 4) });
  assert.throws(() => { for (const ev of gen) { if (ev.type === 'action') turns++; } }, (e) => e.code === 'infinite');
  assert.equal(turns, 4);
});

test('endless recursion is found', () => {
  const { program } = parse('příkaz a\n vlevo\n a\nkonec\na');
  let turns = 0;
  const gen = execute(program, { sense: () => false, stateKey: () => String(turns % 4) });
  assert.throws(() => { for (const ev of gen) { if (ev.type === 'action') turns++; } }, (e) => e.code === 'infinite');
  assert.equal(turns, 4);
});

test('events: loop rounds, tests and calls are reported', () => {
  const { program } = parse('opakuj 2\n když je zeď\n  vlevo\n konec\nkonec');
  const events = [...execute(program, { sense: () => true, stateKey: () => 'x' })].map((e) => e.type + (e.i ?? '') + (e.value ?? ''));
  assert.deepEqual(events, ['loop1', 'testtrue', 'action', 'loop2', 'testtrue', 'action']);
});

test('empty program parses', () => {
  const { program, error } = parse('   \n# nic\n');
  assert.equal(error, null);
  assert.equal(program.body.length, 0);
});

// ───────────────────────── syntax highlighting ─────────────────────────

test('highlight: every kind of word gets its class', () => {
  const html = highlightLine('když je krystal', new Set());
  assert.equal(html, '<span class="t-kw">když</span> <span class="t-kw">je</span> <span class="t-sens">krystal</span>');
  assert.match(highlightLine('opakuj 4 krát', new Set()), /t-kw">opakuj.*t-num">4.*t-kw">krát/);
  assert.match(highlightLine('opakuj 4x', new Set()), /t-num">4<\/span><span class="t-kw">x/);
  assert.match(highlightLine('  krok # poznámka', new Set()), /^ {2}<span class="t-act">krok<\/span> <span class="t-com"># poznámka<\/span>$/);
  assert.match(highlightLine('KROK vlevo-vbok', new Set()), /t-act">KROK.*t-act">vlevo-vbok/);
  assert.match(highlightLine('krk', new Set()), /t-unk">krk/);
  assert.match(highlightLine('krok();', new Set()), /t-act">krok<\/span><span class="t-bad">\(/);
});

test('highlight: commands defined by the player', () => {
  const src = 'příkaz otočka\n  vlevo\nkonec\notocka\nneco';
  const defs = collectDefs(src);
  assert.deepEqual([...defs], ['otocka']);
  const lines = highlight(src, defs).split('\n');
  assert.match(lines[0], /t-kw">příkaz<\/span> <span class="t-def">otočka/);
  assert.match(lines[3], /t-def">otocka/);
  assert.match(lines[4], /t-unk">neco/);
  // A known word cannot be the name of a new command.
  assert.match(highlightLine('příkaz krok', new Set()), /t-unk">krok/);
});

test('highlight: HTML in the program is escaped', () => {
  assert.equal(highlightLine('<b>', new Set()), '<span class="t-bad">&lt;</span><span class="t-unk">b</span><span class="t-bad">&gt;</span>');
  assert.equal(richText('a < b `krok` & c'), 'a &lt; b <code><span class="t-act">krok</span></code> &amp; c');
});

test('the secret command tancuj works in every level and cannot be redefined', () => {
  assert.deepEqual(run('tancuj\nTANCUJ'), ['tancuj', 'tancuj']);
  assert.equal(parse('krok\ntancuj', { actions: ['krok'] }).error, null);
  assert.equal(errorOf('příkaz tancuj\n krok\nkonec').code, 'reserved-name');
  // A typo of the secret word does not give the secret away.
  assert.equal(errorOf('tancu').guess, null);
});
