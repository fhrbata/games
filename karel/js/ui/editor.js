// The code editor: a plain <textarea> with a colored copy of the text behind it.
//
// The textarea has transparent text. The <pre> under it shows the same text with
// syntax colors. Both use the same font and size, so the letters line up.
//
// The editor helps with indentation (the rules are in ../lang/indent.js):
//   - Enter gives the new line the right indent. No other line moves.
//   - When the player finishes typing "konec" or "jinak", the word moves to the indent
//     of its block, and the lines inside the block are indented again.
//   - formatCode() (the Formátovat button) indents the whole program.
// All changes go through replace(), so Ctrl+Z still works.

import { collectDefs, highlightLine } from '../lang/highlight.js';
import { normalize } from '../lang/words.js';
import { INDENT, blockLevels, enterIndent, indentOf, reindent } from '../lang/indent.js';

const LINE = 27;   // height of one line in px (must match the CSS)
const PAD = 12;    // padding above the first line in px

// Where line `row` starts in a text split into lines.
const lineOffset = (lines, row) => lines.slice(0, row).reduce((sum, l) => sum + l.length + 1, 0);

export class CodeEditor {
  /**
   * @param {HTMLElement} parent
   * @param {{onChange?: (value: string) => void, onRun?: () => void, onLocked?: () => void, placeholder?: string}} options
   *   onLocked is called when the player tries to type while the editor is read-only
   */
  constructor(parent, { onChange = () => {}, onRun = () => {}, onLocked = () => {}, placeholder = '' } = {}) {
    this.onChange = onChange;
    this.onRun = onRun;
    this.onLocked = onLocked;
    this.root = document.createElement('div');
    this.root.className = 'editor';
    this.root.innerHTML = `
      <div class="ed-gutter" aria-hidden="true"></div>
      <div class="ed-main">
        <div class="ed-marks" aria-hidden="true"><div class="ed-line ed-exec" hidden></div><div class="ed-line ed-error" hidden></div></div>
        <pre class="ed-hl" aria-hidden="true"></pre>
        <textarea class="ed-input" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" aria-label="Program pro robota"></textarea>
      </div>`;
    parent.append(this.root);
    this.gutter = this.root.querySelector('.ed-gutter');
    this.marks = this.root.querySelector('.ed-marks');
    this.execBar = this.root.querySelector('.ed-exec');
    this.errorBar = this.root.querySelector('.ed-error');
    this.pre = this.root.querySelector('.ed-hl');
    this.input = this.root.querySelector('.ed-input');
    this.input.placeholder = placeholder;
    this.badges = new Map(); // line -> element
    this.execLine = null;
    this.errorLine = null;
    this.lineCount = 0;
    this.editing = false;    // true while the editor itself changes the text

    this.input.addEventListener('input', (e) => this.onInput(e));
    this.input.addEventListener('scroll', () => this.syncScroll());
    this.input.addEventListener('keydown', (e) => this.onKey(e));
    this.refresh();
  }

  get value() { return this.input.value; }
  set value(text) {
    this.input.value = text;
    this.input.scrollTop = 0;
    this.refresh();
  }

  focus() { this.input.focus({ preventScroll: true }); }

  setReadOnly(on) {
    this.input.readOnly = on;
    this.root.classList.toggle('is-locked', on);
  }

  // ───────────────────────── drawing ─────────────────────────

  refresh() {
    const text = this.input.value;
    const lines = text.split('\n');
    const defs = collectDefs(text);
    // A trailing space keeps the last empty line as tall as the others.
    this.pre.innerHTML = lines.map((l) => highlightLine(l, defs)).join('\n') + ' ';
    if (lines.length !== this.lineCount) {
      this.lineCount = lines.length;
      this.gutter.innerHTML = lines.map((_, i) => `<div>${i + 1}</div>`).join('');
    }
    this.root.classList.toggle('is-empty', text.length === 0);
    this.syncScroll();
  }

  syncScroll() {
    const { scrollTop, scrollLeft } = this.input;
    this.pre.scrollTop = scrollTop;
    this.pre.scrollLeft = scrollLeft;
    this.gutter.scrollTop = scrollTop;
    this.marks.style.transform = `translateY(${-scrollTop}px)`;
  }

  placeBar(bar, line) {
    bar.hidden = line === null;
    if (line !== null) bar.style.top = `${PAD + (line - 1) * LINE}px`;
  }

  /** Marks the line that the robot runs now. Pass null to remove the mark. */
  setExecLine(line) {
    this.execLine = line;
    this.placeBar(this.execBar, line);
    this.gutter.querySelector('.is-exec')?.classList.remove('is-exec');
    if (line !== null) {
      this.gutter.children[line - 1]?.classList.add('is-exec');
      this.reveal(line);
    }
  }

  /** Marks a line with an error. Pass null to remove the mark. */
  setErrorLine(line) {
    this.errorLine = line;
    this.placeBar(this.errorBar, line);
    this.gutter.querySelector('.is-error')?.classList.remove('is-error');
    if (line !== null) {
      this.gutter.children[line - 1]?.classList.add('is-error');
      this.reveal(line);
    }
  }

  /**
   * Shows a small label at the right end of a line (loop counter, yes / no).
   * @param {'yes'|'no'|'count'} kind
   */
  setBadge(line, text, kind) {
    let badge = this.badges.get(line);
    if (!badge) {
      badge = document.createElement('div');
      badge.className = 'ed-badge';
      badge.style.top = `${PAD + (line - 1) * LINE + 3}px`;
      this.marks.append(badge);
      this.badges.set(line, badge);
    }
    badge.textContent = text;
    badge.dataset.kind = kind;
    badge.classList.remove('is-new');
    void badge.offsetWidth; // restart the pop animation
    badge.classList.add('is-new');
  }

  clearBadges() {
    for (const badge of this.badges.values()) badge.remove();
    this.badges.clear();
  }

  clearMarks() {
    this.setExecLine(null);
    this.setErrorLine(null);
    this.clearBadges();
  }

  // Scrolls so that the line is visible.
  reveal(line) {
    const top = PAD + (line - 1) * LINE;
    const view = this.input;
    if (top < view.scrollTop + LINE) view.scrollTop = Math.max(0, top - LINE * 2);
    else if (top + LINE * 2 > view.scrollTop + view.clientHeight) view.scrollTop = top - view.clientHeight + LINE * 3;
  }

  // ───────────────────────── editing ─────────────────────────

  // Replaces a part of the text. Uses execCommand, so that Ctrl+Z still works.
  replace(start, end, text) {
    this.input.focus({ preventScroll: true });
    this.input.setSelectionRange(start, end);
    const was = this.editing;
    this.editing = true;
    let ok = false;
    try { ok = document.execCommand('insertText', false, text); } catch { /* not supported */ } finally { this.editing = was; }
    if (!ok) this.input.setRangeText(text, start, end, 'end');
  }

  /** Replaces the text between two columns of a line (used by the quick fix of a typo). */
  replaceInLine(line, col, endCol, text) {
    const lines = this.value.split('\n');
    const offset = lineOffset(lines, line - 1);
    this.replace(offset + col, offset + endCol, text);
    this.refresh();
    this.onChange(this.value);
  }

  // Where the current line starts and what is on it before the cursor.
  lineAtCursor() {
    const pos = this.input.selectionStart;
    const start = this.value.lastIndexOf('\n', pos - 1) + 1;
    let end = this.value.indexOf('\n', pos);
    if (end < 0) end = this.value.length;
    return { pos, start, end, text: this.value.slice(start, end), before: this.value.slice(start, pos) };
  }

  onInput(e) {
    // Only typing of the player moves "konec". Not undo, and not the changes the editor makes itself.
    if (!this.editing && e.inputType === 'insertText') this.autoDedent();
    this.refresh();
    this.onChange(this.value);
  }

  onKey(e) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); this.onRun(); return; }
    if (this.input.readOnly) {
      if (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Enter' || e.key === 'Delete') this.onLocked();
      return;
    }
    const { selectionStart: s, selectionEnd: t } = this.input;

    if (e.key === 'Enter' && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      const text = this.value;
      // The rest of the line moves to the new line, without the spaces in front of it.
      let to = t;
      while (text[to] === ' ' || text[to] === '\t') to++;
      let lineEnd = text.indexOf('\n', to);
      if (lineEnd < 0) lineEnd = text.length;
      this.replace(s, to, '\n' + enterIndent(text.slice(0, s), text.slice(to, lineEnd)));
      this.afterEdit();
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      if (s === t && !e.shiftKey) { this.replace(s, t, INDENT); this.afterEdit(); return; }
      // Indent or unindent all selected lines.
      const from = this.value.lastIndexOf('\n', s - 1) + 1;
      let to = this.value.indexOf('\n', Math.max(t - 1, s));
      if (to < 0) to = this.value.length;
      const block = this.value.slice(from, to).split('\n');
      const changed = block.map((l) => (e.shiftKey ? l.replace(/^ {1,2}/, '') : INDENT + l)).join('\n');
      this.replace(from, to, changed);
      this.input.setSelectionRange(from, from + changed.length);
      this.afterEdit();
      return;
    }

    if (e.key === 'Backspace' && s === t) {
      const { before } = this.lineAtCursor();
      // In the indentation, Backspace removes two spaces at once.
      if (before.length >= 2 && /^ +$/.test(before) && before.length % 2 === 0) {
        e.preventDefault();
        this.replace(s - 2, s, '');
        this.afterEdit();
      }
    }
  }

  afterEdit() {
    this.refresh();
    this.onChange(this.value);
    const { pos } = this.lineAtCursor();
    const line = this.value.slice(0, pos).split('\n').length;
    this.reveal(line);
  }

  // When the player finishes typing "konec" or "jinak", the word moves to the indent of the
  // line that opened the block. The lines inside the block are indented again, so commands
  // that the player wrapped in a new block move in.
  autoDedent() {
    if (this.input.selectionStart !== this.input.selectionEnd) return;
    const { pos, start, end, text } = this.lineAtCursor();
    if (pos !== end) return;
    const word = normalize(text.trim());
    if (word !== 'konec' && word !== 'jinak') return;
    const above = start ? this.value.slice(0, start - 1).split('\n') : [];
    const opener = blockLevels(above).stack.at(-1);
    if (!opener) return;
    const from = lineOffset(above, opener.line + 1);
    const lines = [...above.slice(opener.line + 1), text];
    const fixed = reindent(lines, { base: opener.indent, stack: [{ word: opener.word }] }).join('\n');
    if (fixed !== this.value.slice(from, end)) this.replace(from, end, fixed);
    this.input.setSelectionRange(from + fixed.length, from + fixed.length);
  }

  /** Indents the whole program by the block rules. The cursor stays at the same letter. */
  formatCode() {
    if (this.input.readOnly) { this.onLocked(); return; }
    const text = this.value;
    const lines = text.split('\n');
    const caret = this.input.selectionStart;
    const row = text.slice(0, caret).split('\n').length - 1;
    const col = caret - lineOffset(lines, row);
    const fixed = reindent(lines, { keep: row });
    // Replace only the lines that change.
    let a = 0;
    while (a < lines.length && lines[a] === fixed[a]) a++;
    if (a === lines.length) { this.focus(); return; }
    let b = lines.length - 1;
    while (lines[b] === fixed[b]) b--;
    this.replace(lineOffset(lines, a), lineOffset(lines, b) + lines[b].length, fixed.slice(a, b + 1).join('\n'));
    // In the indentation the cursor goes to the first letter of the line.
    const had = indentOf(lines[row]).length;
    const has = indentOf(fixed[row]).length;
    const pos = lineOffset(fixed, row) + Math.min(fixed[row].length, Math.max(has, col - had + has));
    this.input.setSelectionRange(pos, pos);
    this.afterEdit();
  }
}
