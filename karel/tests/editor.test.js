// Tests of the editor rules: indentation.
// Run with: npm test   (or: node --test tests/*.test.js)

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blockLevels, enterIndent, lineWords, reindent } from '../js/lang/indent.js';

const levels = (text) => blockLevels(text.split('\n')).levels;

test('lineWords skips the comment and normalizes the words', () => {
  assert.deepEqual(lineWords('  KDYŽ je zeď # konec'), ['kdyz', 'je', 'zed']);
  assert.deepEqual(lineWords('opakuj 3x'), ['opakuj', 'x']);
  assert.deepEqual(lineWords('// jen poznámka'), []);
});

test('blockLevels: lines inside a block are one level deeper', () => {
  assert.deepEqual(levels('krok\nopakuj 3\nkrok\nvlevo\nkonec\nkrok'), [0, 0, 1, 1, 0, 0]);
  assert.deepEqual(levels('příkaz otočka\nvlevo\nvlevo\nkonec'), [0, 1, 1, 0]);
});

test('blockLevels: jinak stands at the level of its když', () => {
  assert.deepEqual(levels('opakuj 4\nkdyz je zed\nvlevo\njinak\nkrok\nkonec\nkonec'), [0, 1, 2, 1, 2, 1, 0]);
});

test('blockLevels: a block on one line does not change the level', () => {
  assert.deepEqual(levels('opakuj 3 krok konec\nkrok'), [0, 0]);
  assert.deepEqual(levels('kdyz je zed vlevo jinak krok konec\nkrok'), [0, 0]);
});

test('blockLevels: an extra konec and words in comments do not break the levels', () => {
  assert.deepEqual(levels('konec\nkrok'), [0, 0]);
  assert.deepEqual(levels('opakuj 2 # konec\nkrok\nkonec'), [0, 1, 0]);
});

test('blockLevels: tells which blocks are still open', () => {
  assert.deepEqual(blockLevels(['krok', '  opakuj 2', '    krok']).stack, [{ word: 'opakuj', line: 1, indent: '  ' }]);
  // After "jinak" the block still belongs to the line with "když".
  assert.deepEqual(blockLevels(['kdyz je zed', 'vlevo', 'jinak']).stack, [{ word: 'jinak', line: 0, indent: '' }]);
});

test('reindent fixes the indentation and empties blank lines', () => {
  const messy = ['opakuj 4', 'kdyz je zed', '        vlevo', ' jinak', 'krok', '   ', 'konec', '    konec  '];
  assert.deepEqual(reindent(messy), ['opakuj 4', '  kdyz je zed', '    vlevo', '  jinak', '    krok', '', '  konec', 'konec']);
  // The blank line with the cursor keeps its indent.
  assert.deepEqual(reindent(['opakuj 2', '', 'konec'], { keep: 1 }), ['opakuj 2', '  ', 'konec']);
});

test('reindent can start inside a block', () => {
  assert.deepEqual(reindent(['krok', 'krok', 'konec'], { base: '  ', stack: [{ word: 'opakuj' }] }), ['    krok', '    krok', '  konec']);
});

test('enterIndent: the new line gets the indent of the line with the cursor', () => {
  assert.equal(enterIndent('krok'), '');
  assert.equal(enterIndent('opakuj 2\n  krok'), '  ');
  assert.equal(enterIndent('    '), '    ');
});

test('enterIndent: one level more after a line that opens a block', () => {
  assert.equal(enterIndent('opakuj 3'), '  ');
  assert.equal(enterIndent('opakuj 3\n  dokud není zeď'), '    ');
  assert.equal(enterIndent('kdyz je zed\n  vlevo\njinak'), '  ');
  assert.equal(enterIndent('opakuj 3 krok konec'), '');
  assert.equal(enterIndent('opakuj 2\n  krok\nkonec'), '');
});

test('enterIndent: one level less when konec moves to the new line', () => {
  assert.equal(enterIndent('opakuj 3\n  krok', 'konec'), '');
  assert.equal(enterIndent('opakuj 3 krok', 'konec'), '');
});

