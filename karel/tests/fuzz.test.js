// Random programs: whatever the player types, the game must not crash or hang.
// The random generator has a fixed seed, so the test is the same on every run.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse } from '../js/lang/parser.js';
import { KarelError } from '../js/lang/errors.js';
import { highlight } from '../js/lang/highlight.js';
import { World } from '../js/game/world.js';
import { MAX_ACTIONS, Session } from '../js/game/session.js';
import { LEVELS, SANDBOX } from '../js/game/levels.js';

function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ACTIONS = ['krok', 'krok', 'krok', 'vlevo', 'vpravo', 'seber', 'skoč', 'tancuj'];
const SENSORS = ['zeď', 'volno', 'díra', 'krystal', 'cíl', 'červená', 'modrá', 'zelená', 'žlutá'];

// Builds a random program that is correct by construction.
function randomProgram(rng) {
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const defs = rng() < 0.4 ? ['a', 'b'].slice(0, 1 + Math.floor(rng() * 2)) : [];
  const cond = () => `${pick(['je', 'není', ''])} ${pick(SENSORS)}`.trim();
  const block = (depth, indent) => {
    const lines = [];
    const count = 1 + Math.floor(rng() * 4);
    for (let i = 0; i < count; i++) {
      const r = rng();
      const pad = '  '.repeat(indent);
      if (depth > 2 || r < 0.5) lines.push(pad + pick(ACTIONS));
      else if (r < 0.62) lines.push(`${pad}opakuj ${1 + Math.floor(rng() * 5)}`, ...block(depth + 1, indent + 1), `${pad}konec`);
      else if (r < 0.76) lines.push(`${pad}dokud ${cond()}`, ...block(depth + 1, indent + 1), `${pad}konec`);
      else if (r < 0.86) lines.push(`${pad}když ${cond()}`, ...block(depth + 1, indent + 1), `${pad}konec`);
      else if (r < 0.93) lines.push(`${pad}když ${cond()}`, ...block(depth + 1, indent + 1), `${pad}jinak`, ...block(depth + 1, indent + 1), `${pad}konec`);
      else if (defs.length) lines.push(pad + pick(defs));
      else lines.push(pad + pick(ACTIONS));
    }
    return lines;
  };
  const lines = [];
  for (const name of defs) lines.push(`příkaz ${name}`, ...block(1, 1), 'konec');
  lines.push(...block(0, 0));
  return lines.join('\n');
}

const MAPS = [...LEVELS, SANDBOX].flatMap((level) => level.maps.map((map) => ({ map, needAll: level.needAll })));

test('2000 random correct programs always end, on random maps', () => {
  const rng = makeRng(20261129);
  const codes = {};
  for (let i = 0; i < 2000; i++) {
    const source = randomProgram(rng);
    const { program, error } = parse(source);
    assert.equal(error, null, `${error?.message}\n${source}`);
    const { map, needAll } = MAPS[Math.floor(rng() * MAPS.length)];
    const session = new Session(program, new World(map, { needAll }));
    let frame;
    let steps = 0;
    do {
      frame = session.next();
      assert.ok(++steps < 200000, `the program does not end:\n${source}`);
    } while (!frame.done);
    assert.ok(session.actions <= MAX_ACTIONS + 1);
    const code = frame.done.status === 'won' ? 'won' : frame.done.code;
    codes[code] = (codes[code] ?? 0) + 1;
    if (frame.done.error) assert.ok(frame.done.error instanceof KarelError);
  }
  // The random programs must reach the interesting endings, or the test checks nothing.
  for (const code of ['bump', 'fall', 'nopick', 'notgoal', 'infinite']) assert.ok(codes[code] > 0, `no program ended with "${code}"`);
});

test('3000 random texts: the parser and the highlighter never crash', () => {
  const rng = makeRng(424242);
  const pieces = ['krok', 'vlevo', 'opakuj', 'dokud', 'když', 'jinak', 'konec', 'příkaz', 'je', 'není', 'zeď', 'cíl', 'krát', 'x',
    'abc', 'otočka', '3', '0', '12345', '-', '--', '#', '//', '(', ')', ';', '{', '}', '<b>', '&', '"', "'", 'ž', 'Ř', '\t', ' ', '  ', '\n', '\n', '\n'];
  for (let i = 0; i < 3000; i++) {
    let source = '';
    const length = Math.floor(rng() * 30);
    for (let j = 0; j < length; j++) source += pieces[Math.floor(rng() * pieces.length)] + (rng() < 0.7 ? ' ' : '');
    const { program, error } = parse(source);
    assert.ok((program === null) !== (error === null), source);
    if (error) {
      assert.ok(error instanceof KarelError);
      assert.ok(error.message.length > 0);
      assert.ok(error.line === null || (error.line >= 1 && error.line <= source.split('\n').length), `bad line ${error.line} for:\n${source}`);
    }
    const html = highlight(source);
    assert.equal(html.split('\n').length, source.split('\n').length);
    assert.ok(!/<(?!\/?span)/.test(html), `the highlighter let a tag through: ${html}`);
  }
});
