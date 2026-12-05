import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CLASSIC_QUALITY, FrameWatch, MAX_QUALITY, MIN_QUALITY, autoQuality, preset, slowerLevel, toQuality,
} from '../js/render/quality.js';

test('toQuality accepts whole numbers 1..10 and number strings', () => {
  assert.equal(toQuality(1), 1);
  assert.equal(toQuality(10), 10);
  assert.equal(toQuality('7'), 7);
  for (const bad of [0, 11, 2.5, 'auto', '', null, undefined, NaN, 'high']) assert.equal(toQuality(bad), null, String(bad));
});

test('each level has everything of the level below it', () => {
  for (let q = MIN_QUALITY + 1; q <= MAX_QUALITY; q++) {
    const lower = preset(q - 1), higher = preset(q);
    for (const [key, value] of Object.entries(lower)) {
      if (key === 'level' || key === 'blob') continue;
      if (typeof value === 'boolean') assert.ok(!value || higher[key], `${key} turns off at level ${q}`);
      else if (Array.isArray(value)) value.forEach((v, i) => assert.ok(higher[key][i] >= v, `${key}[${i}] goes down at level ${q}`));
      else assert.ok(higher[key] >= value, `${key} goes down at level ${q}`);
    }
  }
});

test('the classic level looks like the first version of the game', () => {
  const q = preset(CLASSIC_QUALITY);
  assert.deepEqual(q.pixelRatio, [1, 2]);
  assert.equal(q.shadows, true);
  assert.equal(q.shadowMap, 2048);
  assert.equal(q.round, 1);
  assert.equal(q.bevel, 0);
  assert.equal(q.texture, 1);
  for (const key of ['blob', 'envLight', 'waves', 'extras', 'wind', 'life', 'post', 'ao']) assert.equal(q[key], false, key);
});

test('no level draws more pixels than the screen has', () => {
  for (let q = MIN_QUALITY; q <= MAX_QUALITY; q++) assert.ok(preset(q).pixelRatio[0] <= 1, `level ${q}`);
});

test('an unknown level gives the classic level', () => {
  assert.equal(preset('auto').level, CLASSIC_QUALITY);
  assert.equal(preset(42).level, CLASSIC_QUALITY);
});

test('autoQuality picks a level from the device', () => {
  assert.equal(autoQuality({ gpu: 'Google SwiftShader' }), 2);
  assert.equal(autoQuality({ gpu: 'llvmpipe (LLVM 15.0.7, 256 bits)' }), 2);
  assert.equal(autoQuality({ gpu: 'Apple GPU', coarse: true }), 5);
  assert.equal(autoQuality({ gpu: 'NVIDIA GeForce RTX 3060', cores: 4 }), 5);
  assert.equal(autoQuality({ gpu: 'Intel(R) UHD Graphics 620' }), 7);
  assert.equal(autoQuality({ gpu: 'NVIDIA GeForce RTX 3060' }), 9);
  assert.equal(autoQuality(), 9);
});

test('slowerLevel goes one level down, two when the game is very slow', () => {
  assert.equal(slowerLevel(9, 45), 8);
  assert.equal(slowerLevel(9, 45, 40), 8);
  assert.equal(slowerLevel(9, 120), 7);
  assert.equal(slowerLevel(2, 120), 1);
  assert.equal(slowerLevel(1, 120), null);
  assert.equal(slowerLevel('x', 50), null);
});

test('FrameWatch tells when the frames are too slow', () => {
  const watch = new FrameWatch({ span: 1, slowMs: 40, warmup: 0.5 });
  // The warmup is not measured.
  for (let i = 0; i < 5; i++) assert.equal(watch.add(100), false);
  // One second of 50 ms frames: too slow.
  let slow = false;
  for (let i = 0; i < 25; i++) slow = watch.add(50) || slow;
  assert.equal(slow, true);
  assert.equal(watch.average, 50);
  // One second of 20 ms frames: fine.
  slow = false;
  for (let i = 0; i < 50; i++) slow = watch.add(20) || slow;
  assert.equal(slow, false);
  // A hidden tab gives a long gap: it is not counted.
  assert.equal(watch.add(5000), false);
});
