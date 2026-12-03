// Lexer: turns the program text into a list of words and numbers.
//
// The language has only two kinds of tokens:
//   word    letters, digits, "_" and "-" (for example: krok, otočka, čelem-vzad)
//   number  digits (for example: 4)
// A comment starts with "#" or "//" and runs to the end of the line.

import { KarelError, q } from './errors.js';
import { normalize } from './words.js';

const LETTER = /[\p{L}_]/u;
const WORD_CHAR = /[\p{L}\p{N}_]/u;
const DIGIT = /[0-9]/;

const CHAR_ADVICE = {
  '(': 'Závorky tady nepotřebuješ. Napiš jen slovo, třeba `krok`.',
  ')': 'Závorky tady nepotřebuješ. Napiš jen slovo, třeba `krok`.',
  ';': 'Středník tady nepotřebuješ. Stačí každý příkaz napsat na nový řádek.',
  '{': 'Složené závorky tady nejsou. Blok se ukončuje slovem `konec`.',
  '}': 'Složené závorky tady nejsou. Blok se ukončuje slovem `konec`.',
  ':': 'Dvojtečku tady nepotřebuješ.',
  '.': 'Tečky do programu nepatří.',
  ',': 'Čárky do programu nepatří.',
  '!': 'Vykřičník tady nepotřebuješ. Opak podmínky se píše slovem `není`.',
  '=': 'Rovnítko tady nepotřebuješ.',
};

/**
 * @param {string} source
 * @returns {Array<{type:'word'|'number', text:string, norm:string, value?:number, line:number, col:number, endCol:number}>}
 * @throws {KarelError} when the text contains a character that does not belong to the language
 */
export function tokenize(source) {
  const tokens = [];
  const lines = source.split(/\r?\n/);
  for (let li = 0; li < lines.length; li++) {
    const text = lines[li];
    const line = li + 1;
    let i = 0;
    while (i < text.length) {
      const ch = text[i];
      if (ch === ' ' || ch === '\t' || ch === ' ') { i++; continue; }
      if (ch === '#' || (ch === '/' && text[i + 1] === '/')) break; // comment
      if (DIGIT.test(ch)) {
        let j = i;
        while (j < text.length && DIGIT.test(text[j])) j++;
        const digits = text.slice(i, j);
        tokens.push({ type: 'number', text: digits, norm: digits, value: Number(digits), line, col: i, endCol: j });
        // "4-krát" is the old way to write "4 krát". Skip the hyphen.
        if (text[j] === '-' && j + 1 < text.length && LETTER.test(text[j + 1])) j++;
        i = j;
        continue;
      }
      if (LETTER.test(ch)) {
        let j = i + 1;
        while (j < text.length) {
          if (WORD_CHAR.test(text[j])) { j++; continue; }
          // A hyphen is part of the word only between two word characters.
          if (text[j] === '-' && j + 1 < text.length && WORD_CHAR.test(text[j + 1])) { j += 2; continue; }
          break;
        }
        const word = text.slice(i, j);
        tokens.push({ type: 'word', text: word, norm: normalize(word), line, col: i, endCol: j });
        i = j;
        continue;
      }
      throw new KarelError(
        `Znak ${q(ch)} do programu nepatří.`,
        { line, col: i, endCol: i + 1 },
        { code: 'char', tip: CHAR_ADVICE[ch] ?? 'Program se skládá jen ze slov a čísel.' },
      );
    }
  }
  return tokens;
}
