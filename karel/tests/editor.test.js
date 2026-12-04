// Tests of the editor rules: indentation and word completion.
// Run with: npm test   (or: node --test tests/*.test.js)

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blockLevels, enterIndent, lineWords, reindent } from '../js/lang/indent.js';
import { completions, definedCommands } from '../js/lang/complete.js';
import { labelOf } from '../js/lang/words.js';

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

// ───────────────────────── completion ─────────────────────────

const W = (norm, kind) => ({ norm, label: labelOf(norm), kind });
const ALL = [
  W('krok', 'act'), W('vlevo', 'act'), W('vpravo', 'act'), W('seber', 'act'), W('skoc', 'act'),
  W('opakuj', 'kw'), W('dokud', 'kw'), W('kdyz', 'kw'), W('jinak', 'kw'), W('prikaz', 'kw'), W('konec', 'kw'),
  W('je', 'kw'), W('neni', 'kw'), W('zed', 'sens'), W('volno', 'sens'), W('krat', 'kw'),
];
// "|" marks the cursor.
const offer = (text, words = ALL) => completions(text.replace('|', ''), text.indexOf('|'), words).items.map((w) => w.label);

test('completion offers words that start with the typed letters', () => {
  assert.deepEqual(offer('kr|'), ['krok']);
  assert.deepEqual(offer('k|'), ['krok', 'když']);
  assert.deepEqual(offer('v|'), ['vlevo', 'vpravo']);
  assert.deepEqual(offer('KR|'), ['krok']);
  assert.deepEqual(offer('kd|'), ['když']);
});

test('completion offers only the words of the level', () => {
  assert.deepEqual(offer('k|', [W('krok', 'act')]), ['krok']);
  assert.deepEqual(offer('v|', [W('krok', 'act')]), []);
});

test('completion offers nothing for a finished word, a number, a comment or inside a word', () => {
  assert.deepEqual(offer('krok|'), []);
  assert.deepEqual(offer('kdyz|'), []);
  assert.deepEqual(offer('opakuj 3|'), []);
  assert.deepEqual(offer('# kr|'), []);
  assert.deepEqual(offer('krok // k|'), []);
  assert.deepEqual(offer('k|rok'), []);
  assert.deepEqual(offer('|'), []);
  assert.deepEqual(offer('krok |'), []);
});

test('completion: konec and jinak only inside a block, příkaz only outside', () => {
  assert.deepEqual(offer('opakuj 2\n  k|'), ['krok', 'když', 'konec']);
  assert.deepEqual(offer('kdyz je zed\n  vlevo\nj|'), ['jinak']);
  assert.deepEqual(offer('opakuj 2\n  j|'), []);
  assert.deepEqual(offer('kdyz je zed\n  vlevo\njinak\n  j|'), []);
  assert.deepEqual(offer('p|'), ['příkaz']);
  assert.deepEqual(offer('opakuj 2\n  p|'), []);
});

test('completion: after dokud and když comes a condition', () => {
  assert.deepEqual(offer('dokud |'), ['je', 'není', 'zeď', 'volno']);
  assert.deepEqual(offer('dokud n|'), ['není']);
  assert.deepEqual(offer('dokud není |'), ['zeď', 'volno']);
  assert.deepEqual(offer('když je z|'), ['zeď']);
});

test('completion: nothing after opakuj and příkaz, krát after the number', () => {
  assert.deepEqual(offer('opakuj |'), []);
  assert.deepEqual(offer('opakuj 3 k|'), ['krát', 'krok', 'když', 'konec']);
  assert.deepEqual(offer('příkaz |'), []);
  assert.deepEqual(offer('příkaz ot|'), []);
});

test('completion offers the commands of the player as written', () => {
  assert.deepEqual(offer('příkaz Otočka\n  vlevo\n  vlevo\nkonec\not|'), ['Otočka']);
  assert.deepEqual(offer('příkaz skok2\nkonec\nsk|'), ['skoč', 'skok2']);
});

test('completion tells where the typed word starts', () => {
  const r = completions('krok\n  vl', 9, ALL);
  assert.equal(r.start, 7);
  assert.equal(r.prefix, 'vl');
});

test('definedCommands skips names the robot already knows', () => {
  assert.deepEqual(definedCommands('příkaz krok\nkonec\npříkaz zvedni\nkonec'), []);
  assert.deepEqual(definedCommands('příkaz a\nkonec\npříkaz a\nkonec').map((d) => d.label), ['a']);
});
