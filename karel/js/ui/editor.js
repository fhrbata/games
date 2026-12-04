// The code editor: a plain <textarea> with a colored copy of the text behind it.
//
// The textarea has transparent text. The <pre> under it shows the same text with
// syntax colors. Both use the same font and size, so the letters line up.
// The editor also indents new lines and moves "konec" back to the left.

import { collectDefs, highlightLine } from '../lang/highlight.js';
import { normalize } from '../lang/words.js';

const LINE = 27;   // height of one line in px (must match the CSS)
const PAD = 12;    // padding above the first line in px
const INDENT = '  ';
const OPENERS = new Set(['opakuj', 'dokud', 'kdyz', 'prikaz']);

const words = (line) => line.replace(/#.*|\/\/.*/, '').trim().split(/\s+/).filter(Boolean).map(normalize);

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

    this.input.addEventListener('input', () => { this.autoDedent(); this.refresh(); this.onChange(this.value); });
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
    let ok = false;
    try { ok = document.execCommand('insertText', false, text); } catch { /* not supported */ }
    if (!ok) this.input.setRangeText(text, start, end, 'end');
  }

  /** Replaces the text between two columns of a line (used by the quick fix of a typo). */
  replaceInLine(line, col, endCol, text) {
    const lines = this.value.split('\n');
    const offset = lines.slice(0, line - 1).reduce((sum, l) => sum + l.length + 1, 0);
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

  onKey(e) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); this.onRun(); return; }
    if (this.input.readOnly) {
      if (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Enter' || e.key === 'Delete') this.onLocked();
      return;
    }
    const { selectionStart: s, selectionEnd: t } = this.input;

    if (e.key === 'Enter' && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      const { before } = this.lineAtCursor();
      const indent = /^[ \t]*/.exec(before)[0];
      const w = words(before);
      const hasOpener = w.some(word => OPENERS.has(word)) || w.includes('jinak');
      const hasCloser = w.at(-1) === 'konec';
      const opens = hasOpener && !hasCloser;
      this.replace(s, t, '\n' + indent + (opens ? INDENT : ''));
      this.formatCode();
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

  // When the player finishes typing "konec" or "jinak", move the word to the
  // indentation of the block it closes.
  autoDedent() {
    if (this.input.selectionStart !== this.input.selectionEnd) return;
    const { pos, start, end, text } = this.lineAtCursor();
    if (pos !== end) return;
    const word = normalize(text.trim());
    if (word !== 'konec' && word !== 'jinak') return;
    // Find the block that is open at this line.
    const stack = [];
    for (const line of this.value.slice(0, start).split('\n')) {
      const indent = /^[ \t]*/.exec(line)[0];
      for (const w of words(line)) {
        if (OPENERS.has(w)) stack.push(indent);
        else if (w === 'konec') stack.pop();
      }
    }
    if (!stack.length) return;
    const want = stack.at(-1);
    const have = /^[ \t]*/.exec(text)[0];
    if (want !== have) this.replace(start, start + have.length, want);
    this.input.setSelectionRange(start + want.length + text.trim().length, start + want.length + text.trim().length);
  }

  // Auto-format all code: fix indentation based on block structure.
  formatCode() {
    const lines = this.input.value.split('\n');
    let depth = 0;
    const formatted = lines.map((line) => {
      const content = line.trim();
      if (!content) return '';
      
      const lineWords = words(line);
      const startsWithCloser = lineWords[0] === 'konec' || lineWords[0] === 'jinak';
      
      if (startsWithCloser && depth > 0) depth--;
      const result = INDENT.repeat(depth) + content;
      
      for (const w of lineWords) {
        if (OPENERS.has(w)) depth++;
        else if (w === 'konec' && !startsWithCloser) depth = Math.max(0, depth - 1);
      }
      return result;
    });
    this.input.value = formatted.join('\n');
    this.refresh();
    this.onChange(this.input.value);
  }
}

