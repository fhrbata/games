// Indentation rules of the robot language. The editor uses them.
//
// A block starts with opakuj, dokud, když or příkaz and ends with konec.
// The lines inside a block are one level (two spaces) deeper than the block.
// "jinak" stands at the level of its "když". The lines after it are one level deeper.
// Indentation does not change what the program does. It only makes it easier to read.

import { normalize } from './words.js';

export const INDENT = '  ';
const OPENERS = new Set(['opakuj', 'dokud', 'kdyz', 'prikaz']);
const WORD = /[\p{L}_][\p{L}\p{N}_]*(?:-[\p{L}\p{N}_]+)*/gu;

/** The normalized words of one line, without the comment. */
export function lineWords(line) {
  return (line.replace(/#.*|\/\/.*/, '').match(WORD) ?? []).map(normalize);
}

/** The spaces and tabs at the start of a line. */
export const indentOf = (line) => /^[ \t]*/.exec(line)[0];

/**
 * Works out the indent level of every line from the block words.
 * @param {string[]} lines
 * @param {{word: string, line?: number, indent?: string}[]} stack  blocks that are open before the first line
 * @returns {{levels: number[], stack: {word: string, line: number, indent: string}[]}}
 *   levels[i] = indent level of lines[i]; stack = blocks still open after the last line, the innermost last.
 *   For each open block: the word that opened it, the index of its line and the indent of that line.
 */
export function blockLevels(lines, stack = []) {
  const open = [...stack];
  const levels = lines.map((line, i) => {
    const words = lineWords(line);
    const closes = words[0] === 'konec' || words[0] === 'jinak';
    const level = closes ? Math.max(0, open.length - 1) : open.length;
    for (const w of words) {
      if (OPENERS.has(w)) open.push({ word: w, line: i, indent: indentOf(line) });
      else if (w === 'konec') open.pop();
      // The block goes on after "jinak". It still belongs to the line with "když".
      else if (w === 'jinak' && open.at(-1)?.word === 'kdyz') open[open.length - 1] = { ...open.at(-1), word: 'jinak' };
    }
    return level;
  });
  return { levels, stack: open };
}

/**
 * Indents lines by the block rules. Blank lines become empty.
 * @param {string[]} lines
 * @param {{base?: string, stack?: object[], keep?: number}} options
 *   base = indent of level 0; stack = blocks open before the first line (see blockLevels);
 *   keep = index of a blank line that gets its indent anyway (the line with the cursor)
 * @returns {string[]}
 */
export function reindent(lines, { base = '', stack = [], keep = -1 } = {}) {
  const { levels } = blockLevels(lines, stack);
  return lines.map((line, i) => {
    const text = line.trim();
    if (!text && i !== keep) return '';
    return base + INDENT.repeat(levels[i]) + text;
  });
}

/**
 * The indent of a new line when the player presses Enter. The new line gets the indent
 * of the line with the cursor. One level more when that line opens a block. One level
 * less when the text that moves to the new line starts with "konec" or "jinak".
 * @param {string} before  the whole program before the cursor
 * @param {string} after  the rest of the line after the cursor
 */
export function enterIndent(before, after = '') {
  const lines = before.split('\n');
  const { levels, stack } = blockLevels(lines);
  let delta = stack.length - levels.at(-1);
  const next = lineWords(after)[0];
  if ((next === 'konec' || next === 'jinak') && stack.length) delta--;
  const have = indentOf(lines.at(-1)).replaceAll('\t', INDENT).length;
  return ' '.repeat(Math.max(0, have + delta * INDENT.length));
}
