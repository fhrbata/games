// Tests of the world rules and of running programs in it.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../js/game/world.js';
import { Session } from '../js/game/session.js';
import { parse } from '../js/lang/parser.js';

// Runs a program in a world to the end. Returns the last frame's "done".
function play(rows, source, options) {
  const world = new World(rows, options);
  const { program, error } = parse(source);
  assert.equal(error, null, error?.message);
  const session = new Session(program, world);
  let frame;
  do { frame = session.next(); } while (!frame.done);
  return { done: frame.done, world, session, last: frame };
}

test('map parsing: robot, goal, crystals, size', () => {
  const w = new World(['>.*', '  3', '  G']);
  assert.equal(w.w, 3);
  assert.equal(w.h, 3);
  assert.deepEqual(w.robot, { x: 0, y: 0, dir: 1 });
  assert.deepEqual(w.goal, { x: 2, y: 2 });
  assert.equal(w.total, 4);
  assert.equal(w.cell(1, 1), null);
  assert.equal(w.cell(2, 1).crystals, 3);
  assert.equal(w.cell(5, 5), null);
});

test('map parsing: invalid maps throw', () => {
  assert.throws(() => new World(['..G']), /no robot/);
  assert.throws(() => new World(['>>G']), /more than one robot/);
  assert.throws(() => new World(['>GG']), /more than one goal/);
  assert.throws(() => new World(['>T.G']), /teleport/);
  assert.throws(() => new World(['>?G']), /unknown character/);
});

test('krok moves, reaching the goal wins at once', () => {
  const { done, world, session } = play(['>..G'], 'krok krok krok krok krok');
  assert.equal(done.status, 'won');
  assert.equal(session.actions, 3);
  assert.deepEqual({ x: world.robot.x, y: world.robot.y }, { x: 3, y: 0 });
});

test('program that ends before the goal fails with notgoal', () => {
  assert.equal(play(['>..G'], 'krok').done.code, 'notgoal');
});

test('empty program and a program with only a definition', () => {
  assert.equal(play(['>..G'], '# nic').done.code, 'empty');
  assert.equal(play(['>..G'], 'příkaz a krok konec').done.code, 'onlydefs');
});

test('turning', () => {
  const w = new World(['^']);
  assert.equal(w.act('vlevo').dir, 3);
  assert.equal(w.act('vlevo').dir, 2);
  assert.equal(w.act('vpravo').dir, 3);
  assert.equal(w.act('vpravo').dir, 0);
  assert.equal(w.act('vpravo').dir, 1);
});

test('walking into a wall is a fatal bump', () => {
  const { done, last, world } = play(['>.#G'], 'krok krok krok');
  assert.equal(done.code, 'bump');
  assert.equal(last.result.kind, 'bump');
  assert.equal(last.result.what, 'wall');
  assert.equal(world.robot.x, 1);
  assert.equal(world.status, 'dead');
});

test('walking off the floor is a fatal fall', () => {
  const { done, last } = play(['>. G'], 'krok krok');
  assert.equal(done.code, 'fall');
  assert.deepEqual(last.result.to, { x: 2, y: 0 });
  assert.equal(play(['>'], 'krok').done.code, 'fall'); // edge of the map
  assert.equal(play(['^'], 'krok').done.code, 'fall');
});

test('seber takes one crystal, fails when there is none', () => {
  const { done, world } = play(['>*3G'], 'krok seber krok seber seber seber krok');
  assert.equal(done.status, 'won');
  assert.equal(world.collected, 4);
  assert.equal(play(['>.G'], 'krok seber').done.code, 'nopick');
  assert.equal(play(['>*G'], 'krok seber seber').done.code, 'nopick');
});

test('skoč jumps over one cell', () => {
  assert.equal(play(['> G'], 'skoč').done.status, 'won');
  assert.equal(play(['>.G'], 'skoč').done.status, 'won'); // over a floor cell too
  const fall = play(['>. G'], 'skoč');
  assert.equal(fall.done.code, 'fall');
  assert.equal(fall.last.result.kind, 'jumpfall');
  const wallMid = play(['>#.G'], 'skoč');
  assert.equal(wallMid.done.code, 'bump');
  assert.equal(wallMid.last.result.mid, true);
  const wallEnd = play(['> #G'], 'skoč');
  assert.equal(wallEnd.done.code, 'bump');
  assert.equal(wallEnd.last.result.mid, false);
});

test('a jump skips what is on the middle cell', () => {
  const { world } = play(['>B.=G'], 'skoč krok');
  assert.equal(world.open, false);
  assert.equal(world.status, 'dead');
});

test('sensors', () => {
  const w = new World(['>#', '. ']);
  assert.equal(w.sense('zed'), true);
  assert.equal(w.sense('volno'), false);
  assert.equal(w.sense('dira'), false);
  w.act('vpravo'); // now facing south, floor ahead
  assert.equal(w.sense('zed'), false);
  assert.equal(w.sense('volno'), true);
  assert.equal(w.sense('dira'), false);
  w.act('vpravo'); // facing west, edge of the map
  assert.equal(w.sense('zed'), false);
  assert.equal(w.sense('volno'), false);
  assert.equal(w.sense('dira'), true);

  const c = new World(['>*rbgyG']);
  assert.equal(c.sense('krystal'), false);
  c.act('krok');
  assert.equal(c.sense('krystal'), true);
  c.act('seber');
  assert.equal(c.sense('krystal'), false);
  for (const color of ['cervena', 'modra', 'zelena', 'zluta']) {
    c.act('krok');
    for (const other of ['cervena', 'modra', 'zelena', 'zluta']) assert.equal(c.sense(other), other === color);
    assert.equal(c.sense('cil'), false);
  }
});

test('button opens bridges and gates', () => {
  const w = new World(['>B=DG']);
  assert.equal(w.sense('volno'), true);
  assert.equal(w.isFloor(2, 0), false);
  assert.equal(w.isBlocked(3, 0), true);
  const r = w.act('krok');
  assert.equal(r.effects[0].kind, 'button');
  assert.deepEqual(r.effects[0].targets, [{ x: 2, y: 0, type: 'bridge' }, { x: 3, y: 0, type: 'gate' }]);
  assert.equal(w.isFloor(2, 0), true);
  assert.equal(w.isBlocked(3, 0), false);
  assert.equal(play(['>B=DG'], 'opakuj 4 krok konec').done.status, 'won');
});

test('closed bridge is a hole, closed gate is a wall', () => {
  const bridge = new World(['>=G']);
  assert.equal(bridge.sense('dira'), true);
  assert.equal(bridge.act('krok').kind, 'fall');
  const gate = new World(['>DG']);
  assert.equal(gate.sense('zed'), true);
  const r = gate.act('krok');
  assert.equal(r.kind, 'bump');
  assert.equal(r.what, 'gate');
});

test('teleport moves the robot and keeps its direction', () => {
  const w = new World(['>T  ', '    ', 'G.T.']);
  const r = w.act('krok');
  assert.deepEqual(r.effects, [{ kind: 'teleport', from: { x: 1, y: 0 }, to: { x: 2, y: 2 } }]);
  assert.deepEqual(w.robot, { x: 2, y: 2, dir: 1 });
  w.act('krok');
  w.act('vlevo'); w.act('vlevo');
  const back = w.act('krok'); // stepping on the teleport again sends the robot back
  assert.equal(back.effects[0].kind, 'teleport');
  assert.deepEqual({ x: w.robot.x, y: w.robot.y }, { x: 1, y: 0 });
});

test('two teleport pairs are independent', () => {
  const { done } = play(['>T U', 'UG T'], 'krok krok krok'); // T -> (3,1) facing east ... falls
  assert.equal(done.code, 'fall');
  const w = new World(['>T.U', 'U.GT']);
  w.act('krok');
  assert.deepEqual({ x: w.robot.x, y: w.robot.y }, { x: 3, y: 1 });
});

test('needAll: the goal stays closed until all crystals are collected', () => {
  const locked = play(['>*G'], 'krok krok', { needAll: true });
  assert.equal(locked.done.code, 'locked');
  assert.equal(locked.world.status, 'play');
  const open = play(['>*G'], 'krok seber krok', { needAll: true });
  assert.equal(open.done.status, 'won');
  // Walking over the closed goal and coming back with the crystal works.
  const back = play(['>G*'], 'krok krok seber vlevo vlevo krok', { needAll: true });
  assert.equal(back.done.status, 'won');
});

test('without needAll the goal is open from the start', () => {
  const { done, world } = play(['>*G'], 'krok krok');
  assert.equal(done.status, 'won');
  assert.equal(world.collected, 0);
});

test('endless loops are reported as failed runs, not as crashes', () => {
  const spin = play(['>.G'], 'dokud není zeď\n vlevo\nkonec');
  assert.equal(spin.done.code, 'infinite');
  assert.equal(spin.session.actions, 4);
  const idle = play(['>.G'], 'dokud není zeď\nkonec');
  assert.equal(idle.done.code, 'infinite');
  const walk = play(['...', '.>.', '...'], 'příkaz a\n vlevo\n a\nkonec\na');
  assert.equal(walk.done.code, 'infinite');
});

test('a long but finite program is not reported as endless', () => {
  const rows = ['>' + '.'.repeat(30) + 'G'];
  assert.equal(play(rows, 'dokud není cíl\n krok\nkonec').done.status, 'won');
  assert.equal(play(['>#'], 'opakuj 200 vlevo konec').done.code, 'notgoal');
});

test('stateKey changes with position, direction, crystals and the button', () => {
  const w = new World(['>*B=']);
  const keys = new Set([w.stateKey()]);
  for (const a of ['krok', 'seber', 'vlevo', 'vpravo', 'krok']) { w.act(a); keys.add(w.stateKey()); }
  assert.equal(keys.size, 5); // vlevo + vpravo returns to an earlier state
});

test('the secret command tancuj changes nothing in the world', () => {
  const w = new World(['>.G']);
  const before = w.stateKey();
  assert.deepEqual(w.act('tancuj'), { kind: 'dance' });
  assert.equal(w.stateKey(), before);
  assert.equal(play(['>.G'], 'tancuj krok krok').done.status, 'won');
  assert.equal(play(['>.G'], 'dokud není zeď\n tancuj\nkonec').done.code, 'infinite');
});
