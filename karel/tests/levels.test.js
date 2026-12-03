// Tests of the level data. Every level must be solvable with three stars by
// its reference solution, and its limits must really force the lesson.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, WORLDS, SANDBOX, getLevel, knownWords, levelsOf, nextLevel } from '../js/game/levels.js';
import { playLevel } from '../js/game/session.js';
import { World } from '../js/game/world.js';
import { parse } from '../js/lang/parser.js';
import { ACTIONS, KEYWORDS, SENSORS } from '../js/lang/words.js';

// Breadth-first search for the shortest list of commands that solves one map
// and collects every crystal. Returns the commands as a flat program, or null.
function shortestFlatProgram(level, mapIndex) {
  const start = new World(level.maps[mapIndex], { needAll: true });
  const snapshot = (w) => ({ robot: { ...w.robot }, open: w.open, collected: w.collected, crystals: w.cells.map((c) => c?.crystals ?? 0) });
  const restore = (w, s) => {
    w.robot = { ...s.robot }; w.open = s.open; w.collected = s.collected; w.status = 'play';
    w.cells.forEach((c, i) => { if (c) c.crystals = s.crystals[i]; });
  };
  const key = (s) => `${s.robot.x},${s.robot.y},${s.robot.dir},${s.open},${s.crystals.join('')}`;
  const first = snapshot(start);
  const seen = new Set([key(first)]);
  let frontier = [{ state: first, path: [] }];
  for (let depth = 0; depth < 200 && frontier.length; depth++) {
    const next = [];
    for (const { state, path } of frontier) {
      for (const action of level.actions) {
        restore(start, state);
        const result = start.act(action);
        if (result.fatal) continue;
        if (start.status === 'won') return [...path, action];
        const s = snapshot(start);
        const k = key(s);
        if (seen.has(k)) continue;
        seen.add(k);
        next.push({ state: s, path: [...path, action] });
      }
    }
    frontier = next;
  }
  return null;
}

test('level ids are unique and worlds exist', () => {
  const ids = LEVELS.map((l) => l.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const level of LEVELS) assert.ok(WORLDS.some((w) => w.id === level.world), level.id);
  for (const world of WORLDS) assert.ok(levelsOf(world.id).length >= 5, world.id);
  assert.equal(getLevel('louka-1').number, 1);
  assert.equal(nextLevel('louka-8').id, 'poust-1');
  assert.equal(nextLevel(LEVELS.at(-1).id), null);
});

test('every level has the texts a player needs', () => {
  for (const level of LEVELS) {
    assert.ok(level.title, level.id);
    assert.ok(level.intro, level.id + ' intro');
    assert.ok(level.task, level.id + ' task');
    assert.ok(level.hints.length >= 2, level.id + ' hints');
    assert.ok(level.solution, level.id + ' solution');
  }
});

test('maps are rectangular and all maps of a level have the same crystals rule', () => {
  for (const level of [...LEVELS, SANDBOX]) {
    for (const [i, map] of level.maps.entries()) {
      const widths = new Set(map.map((row) => row.length));
      assert.equal(widths.size, 1, `${level.id} map ${i + 1}: rows have different lengths`);
      const world = new World(map, { needAll: level.needAll });
      if (!level.sandbox) assert.ok(world.goal, `${level.id} map ${i + 1}: no goal`);
      if (level.needAll) assert.ok(world.total > 0, `${level.id} map ${i + 1}: needAll without crystals`);
    }
  }
});

test('words in "teaches" exist and each is taught once', () => {
  const seen = new Set();
  for (const level of LEVELS) {
    for (const word of level.teaches ?? []) {
      assert.ok(word in ACTIONS || word in KEYWORDS || word in SENSORS, `${level.id}: ${word}`);
      assert.ok(!seen.has(word), `${level.id}: ${word} is taught twice`);
      seen.add(word);
      if (word in ACTIONS) assert.ok(level.actions.includes(word), `${level.id}: teaches ${word} but does not allow it`);
    }
  }
  assert.deepEqual(knownWords(getLevel('louka-3')), ['krok', 'vlevo', 'vpravo']);
});

for (const level of LEVELS) {
  test(`${level.id} "${level.title}": the reference solution gets three stars`, () => {
    const result = playLevel(level, level.solution);
    assert.ok(result.ok, `failed with code "${result.code}" on map ${(result.failedMap ?? 0) + 1}: ${result.error?.message ?? ''}`);
    assert.equal(result.allCrystals, true, 'the solution leaves crystals behind');
    assert.equal(result.stars, 3, `commands: ${result.commands}, par: ${level.par}`);
    if (level.maxCommands) assert.ok(result.commands <= level.maxCommands);
  });

  if (level.starter) {
    test(`${level.id}: the starter code parses`, () => {
      const { error } = parse(level.starter, { actions: level.actions });
      assert.equal(error, null, error?.message);
    });
  }

  if (level.maps.length > 1) {
    test(`${level.id}: a fixed list of commands cannot pass all maps`, () => {
      for (let i = 0; i < level.maps.length; i++) {
        const flat = shortestFlatProgram(level, i);
        assert.ok(flat, `map ${i + 1} has no solution at all`);
        const result = playLevel({ ...level, maxCommands: null }, flat.join('\n'));
        assert.equal(result.ok, false, `the flat solution of map ${i + 1} passes every map`);
      }
    });
  }

  if (level.maxCommands) {
    test(`${level.id}: the command limit cannot be met by a fixed list of commands`, () => {
      const flat = shortestFlatProgram(level, 0);
      assert.ok(flat, 'the map has no solution at all');
      assert.ok(flat.length > level.maxCommands, `flat solution has ${flat.length} commands, limit is ${level.maxCommands}`);
    });
  }
}

test('an empty program and a wrong program fail in every level', () => {
  for (const level of LEVELS) {
    assert.equal(playLevel(level, '').ok, false, level.id);
    assert.equal(playLevel(level, 'vlevo').ok, false, level.id);
  }
});

test('a program over the hard limit is rejected before it runs', () => {
  const level = getLevel('poust-1');
  const result = playLevel(level, 'krok\n'.repeat(9));
  assert.equal(result.ok, false);
  assert.equal(result.code, 'toomany');
  assert.equal(result.commands, 9);
});

test('missing crystals or a long program cost a star', () => {
  const crystal = getLevel('louka-5');
  assert.equal(playLevel(crystal, 'krok\nkrok\nkrok\nkrok').stars, 2);
  const spiral = getLevel('poust-7');
  const long = 'opakuj 6 krok konec\nseber\nvpravo\nopakuj 6 krok konec\nseber\nvpravo\nopakuj 6 krok konec\nseber\nvpravo\n'
    + 'opakuj 4 krok konec\nvpravo\nopakuj 4 krok konec\nvpravo\nkrok\nkrok\nvpravo\nkrok\nkrok';
  const result = playLevel({ ...spiral, maxCommands: null }, long);
  assert.equal(result.ok, true);
  assert.equal(result.stars, 2);
});

test('the sandbox map is valid', () => {
  const world = new World(SANDBOX.maps[0]);
  assert.equal(world.goal, null);
  assert.ok(world.total > 0);
});
