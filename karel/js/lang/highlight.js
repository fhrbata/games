// Syntax highlighting for the editor and the handbook.
// It never fails: text that is not a valid program is still colored.

import { ALIASES, isAction, isKeyword, isSensor, normalize } from './words.js';

const TOKEN = /(\s+)|(#.*|\/\/.*)|(\d+)|([\p{L}_][\p{L}\p{N}_]*(?:-[\p{L}\p{N}_]+)*)|(.)/gu;

const escapeHtml = (text) => text.replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]));

// Names of the commands that the program defines with "příkaz".
export function collectDefs(source) {
  const defs = new Set();
  for (const line of source.split('\n')) {
    const m = /^\s*(\S+)\s+([\p{L}_][\p{L}\p{N}_]*(?:-[\p{L}\p{N}_]+)*)/u.exec(line.replace(/#.*|\/\/.*/, ''));
    if (m && normalize(m[1]) === 'prikaz') defs.add(normalize(m[2]));
  }
  return defs;
}

/**
 * @param {string} line  one line of a program
 * @param {Set<string>} defs  result of collectDefs()
 * @returns {string} HTML with <span class="t-..."> around the tokens
 */
export function highlightLine(line, defs) {
  let html = '';
  let prev = '';
  for (const m of line.matchAll(TOKEN)) {
    const [text, space, comment, number, word] = m;
    if (space) { html += space; continue; }
    let cls;
    if (comment) cls = 't-com';
    else if (number) cls = 't-num';
    else if (word) {
      const norm = ALIASES[normalize(word)] ?? normalize(word);
      if (prev === 'prikaz') cls = isAction(norm) || isKeyword(norm) || isSensor(norm) ? 't-unk' : 't-def';
      else if (isAction(norm)) cls = 't-act';
      else if (isKeyword(norm) || (norm === 'x' && prev === '#number')) cls = 't-kw';
      else if (isSensor(norm)) cls = 't-sens';
      else if (defs.has(norm)) cls = 't-def';
      else cls = 't-unk';
      prev = norm;
    } else cls = 't-bad';
    if (number) prev = '#number';
    else if (!word) prev = '';
    html += `<span class="${cls}">${escapeHtml(text)}</span>`;
  }
  return html;
}

export function highlight(source, defs = collectDefs(source)) {
  return source.split('\n').map((line) => highlightLine(line, defs)).join('\n');
}

// Turns `code` marks in a text into highlighted <code> elements. The rest is escaped.
export function richText(text) {
  return text.split('`').map((part, i) => (i % 2 ? `<code>${highlightLine(part, new Set())}</code>` : escapeHtml(part))).join('');
}
