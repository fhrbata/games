// Tests of the handbook and the lesson cards: every example program must run
// without an accident, and every lesson a level points to must exist.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MANUAL, LESSONS } from '../js/content/manual.js';
import { LEVELS } from '../js/game/levels.js';
import { World } from '../js/game/world.js';
import { Session } from '../js/game/session.js';
import { parse } from '../js/lang/parser.js';

function* allBlocks() {
  for (const chapter of MANUAL) for (const block of chapter.blocks) yield [`handbook "${chapter.title}"`, block];
  for (const [id, lesson] of Object.entries(LESSONS)) for (const block of lesson.blocks) yield [`lesson "${id}"`, block];
}

test('chapters and lessons have ids, titles and text', () => {
  assert.equal(new Set(MANUAL.map((c) => c.id)).size, MANUAL.length);
  for (const chapter of MANUAL) {
    assert.ok(chapter.title);
    assert.ok(chapter.blocks.length > 0, chapter.id);
  }
  for (const [id, lesson] of Object.entries(LESSONS)) {
    assert.ok(lesson.title && lesson.tag, id);
    assert.ok(MANUAL.some((c) => c.id === lesson.more), `${id}: "more" points to a missing chapter`);
  }
});

test('every lesson used by a level exists', () => {
  for (const level of LEVELS) {
    if (level.lesson) assert.ok(LESSONS[level.lesson], `${level.id}: lesson "${level.lesson}"`);
  }
});

test('every example program parses', () => {
  for (const [where, block] of allBlocks()) {
    const code = block.code ?? block.demo?.code;
    if (!code) continue;
    const { error } = parse(code);
    assert.equal(error, null, `${where}: ${error?.message}\n${code}`);
  }
});

test('every animated example runs without an accident', () => {
  let count = 0;
  for (const [where, block] of allBlocks()) {
    if (!block.demo) continue;
    count++;
    const world = new World(block.demo.map);
    const { program } = parse(block.demo.code);
    const session = new Session(program, world);
    let frame;
    do { frame = session.next(); } while (!frame.done);
    const label = `${where}:\n${block.demo.code}`;
    if (world.goal) assert.equal(frame.done.status, 'won', `${label}\nended with "${frame.done.code}"`);
    else assert.equal(frame.done.code, 'notgoal', label);
  }
  assert.ok(count > 25);
});

test('texts use only known block kinds', () => {
  const kinds = new Set(['h', 'p', 'list', 'tip', 'warn', 'code', 'demo', 'table']);
  for (const [where, block] of allBlocks()) {
    const kind = Object.keys(block).find((k) => kinds.has(k));
    assert.ok(kind, `${where}: unknown block ${JSON.stringify(block).slice(0, 80)}`);
  }
});
