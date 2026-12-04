// Word completion for the editor: which words fit at the place where the player types.

import { ALIASES, isAction, isKeyword, isSensor, normalize } from './words.js';
import { blockLevels } from './indent.js';

const WORD_CHAR = /[\p{L}\p{N}_-]/u;
const TOKEN = /[\p{L}_][\p{L}\p{N}_]*(?:-[\p{L}\p{N}_]+)*|\d+/gu;
const DEF = /^\s*(\S+)\s+([\p{L}_][\p{L}\p{N}_]*(?:-[\p{L}\p{N}_]+)*)/u;

// After these words something must follow on the same line. The editor adds a space after them.
export const NEEDS_MORE = new Set(['opakuj', 'dokud', 'kdyz', 'je', 'neni', 'prikaz']);
// After these words a condition follows. The list opens before the player types a letter.
const CONDITION = new Set(['dokud', 'kdyz', 'je', 'neni']);

/**
 * Commands that the program defines with "příkaz", written as in the definition.
 * @returns {{norm: string, label: string, kind: 'def', desc: string}[]}
 */
export function definedCommands(source) {
  const list = [];
  for (const line of source.split('\n')) {
    const m = DEF.exec(line.replace(/#.*|\/\/.*/, ''));
    if (!m || normalize(m[1]) !== 'prikaz') continue;
    const norm = normalize(m[2]);
    if (isAction(norm) || isKeyword(norm) || isSensor(norm) || Object.hasOwn(ALIASES, norm)) continue;
    if (!list.some((d) => d.norm === norm)) list.push({ norm, label: m[2], kind: 'def', desc: 'Tvůj vlastní příkaz.' });
  }
  return list;
}

/**
 * Words to offer while the player types.
 * @param {string} text  the whole program
 * @param {number} pos  position of the cursor
 * @param {{norm: string, label: string, kind: string, desc?: string}[]} words  words the robot knows
 *   in this level. kind: 'act' = command, 'kw' = keyword, 'sens' = sensor.
 * @returns {{start: number, prefix: string, items: object[]}}  start = where the word under the
 *   cursor starts, prefix = the typed part of it, items = words to offer (empty: offer nothing)
 */
export function completions(text, pos, words) {
  const none = { start: pos, prefix: '', items: [] };
  if (WORD_CHAR.test(text[pos] ?? '')) return none;     // the cursor is inside a word
  const lineStart = text.lastIndexOf('\n', pos - 1) + 1;
  let start = pos;
  while (start > lineStart && WORD_CHAR.test(text[start - 1])) start--;
  const prefix = text.slice(start, pos);
  if (/^[\d-]/.test(prefix)) return none;               // a number
  const head = text.slice(lineStart, start);
  if (/#|\/\//.test(head)) return none;                 // a comment
  const tokens = (head.match(TOKEN) ?? []).map(normalize);
  const prev = tokens.at(-1) ?? '';
  if (!prefix && !CONDITION.has(prev)) return none;

  let pool;
  if (prev === 'opakuj' || prev === 'prikaz') pool = []; // a number or a new name comes next
  else if (prev === 'dokud' || prev === 'kdyz') pool = words.filter((w) => w.norm === 'je' || w.norm === 'neni' || w.kind === 'sens');
  else if (prev === 'je' || prev === 'neni') pool = words.filter((w) => w.kind === 'sens');
  else {
    // A command. Some words fit only inside a block, or only outside of all blocks.
    const above = lineStart ? text.slice(0, lineStart - 1).split('\n') : [];
    const { stack } = blockLevels([...above, head]);
    const fits = (w) => {
      if (w.kind === 'sens' || w.norm === 'je' || w.norm === 'neni') return false;
      if (w.norm === 'krat') return /^\d+$/.test(prev) && tokens.at(-2) === 'opakuj';
      if (w.norm === 'konec') return stack.length > 0;
      if (w.norm === 'jinak') return stack.at(-1)?.word === 'kdyz';
      if (w.norm === 'prikaz') return stack.length === 0;
      return true;
    };
    const known = words.filter(fits);
    const own = definedCommands(text).filter((d) => !words.some((w) => w.norm === d.norm));
    pool = [
      ...known.filter((w) => w.norm === 'krat'),
      ...known.filter((w) => w.kind === 'act'),
      ...own,
      ...known.filter((w) => w.kind !== 'act' && w.norm !== 'krat'),
    ];
  }
  const p = normalize(prefix);
  if (pool.some((w) => w.norm === p)) return none;      // the word is already complete
  return { start, prefix, items: pool.filter((w) => w.norm.startsWith(p)) };
}
