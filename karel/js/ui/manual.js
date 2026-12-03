// The handbook ("Příručka") and the lesson cards.

import { MANUAL, LESSONS } from '../content/manual.js';
import { collectDefs, highlight, highlightLine } from '../lang/highlight.js';
import { MiniSim } from './minisim.js';
import { el, openModal, trackOverlay } from './dialogs.js';
import { icons } from './icons.js';
import { sfx } from '../audio.js';

const escapeHtml = (text) => text.replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]));

// Text with `code` and **bold** marks -> HTML.
export function formatText(text) {
  return text.split('`').map((part, i) => {
    if (i % 2) return `<code>${highlightLine(part, new Set())}</code>`;
    return escapeHtml(part).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  }).join('');
}

/**
 * Draws a list of text blocks into a container.
 * @returns {MiniSim[]} the animated examples, so the caller can stop them
 */
export function renderBlocks(blocks, container) {
  const sims = [];
  for (const b of blocks) {
    if (b.h) container.append(el(`<h3>${formatText(b.h)}</h3>`));
    else if (b.p) container.append(el(`<p>${formatText(b.p)}</p>`));
    else if (b.list) container.append(el(`<ol>${b.list.map((item) => `<li>${formatText(item)}</li>`).join('')}</ol>`));
    else if (b.tip) container.append(el(`<div class="note tip">${icons.bulb}<div>${formatText(b.tip)}</div></div>`));
    else if (b.warn) container.append(el(`<div class="note warn"><span class="note-mark">!</span><div>${formatText(b.warn)}</div></div>`));
    else if (b.code) container.append(el(`<pre class="code-block">${highlight(b.code, collectDefs(b.code))}</pre>`));
    else if (b.demo) sims.push(new MiniSim(container, b.demo));
    else if (b.table) {
      const head = b.head ? `<thead><tr>${b.head.map((h) => `<th>${formatText(h)}</th>`).join('')}</tr></thead>` : '';
      const rows = b.table.map((row) => `<tr>${row.map((cell) => `<td>${formatText(cell)}</td>`).join('')}</tr>`).join('');
      container.append(el(`<table class="doc-table">${head}<tbody>${rows}</tbody></table>`));
    }
  }
  return sims;
}

/**
 * Opens the handbook over the whole window.
 * @param {string} chapterId  chapter to show first
 * @returns {Promise<void>} resolves when the player closes it
 */
export function openManual(chapterId = MANUAL[0].id) {
  return new Promise((resolve) => {
    const root = el(`
      <div class="manual" role="dialog" aria-modal="true" aria-label="Příručka">
        <div class="manual-box">
          <aside class="manual-side">
            <div class="manual-title">${icons.book}<span>Příručka</span></div>
            <nav>${MANUAL.map((c, i) => `<button class="manual-tab" data-id="${c.id}"><span class="manual-num">${i + 1}</span>${c.title}</button>`).join('')}</nav>
            <button class="btn small plain manual-print">${icons.print}<span>Vytisknout</span></button>
          </aside>
          <main class="manual-main">
            <button class="icon-btn manual-close" title="Zavřít" aria-label="Zavřít">${icons.cross}</button>
            <article class="manual-page doc"></article>
          </main>
        </div>
      </div>`);
    const page = root.querySelector('.manual-page');
    let sims = [];
    const show = (id) => {
      const chapter = MANUAL.find((c) => c.id === id) ?? MANUAL[0];
      sims.forEach((s) => s.destroy());
      page.innerHTML = `<h2>${chapter.title}</h2>`;
      sims = renderBlocks(chapter.blocks, page);
      const index = MANUAL.indexOf(chapter);
      const nav = el('<div class="manual-nav"></div>');
      if (index > 0) nav.append(el(`<button class="btn small plain" data-go="${MANUAL[index - 1].id}">${icons.left}<span>${MANUAL[index - 1].title}</span></button>`));
      nav.append(el('<span style="flex:1"></span>'));
      if (index < MANUAL.length - 1) nav.append(el(`<button class="btn small" data-go="${MANUAL[index + 1].id}"><span>${MANUAL[index + 1].title}</span>${icons.right}</button>`));
      page.append(nav);
      page.scrollTop = 0;
      root.querySelector('.manual-main').scrollTop = 0;
      for (const tab of root.querySelectorAll('.manual-tab')) tab.classList.toggle('is-on', tab.dataset.id === chapter.id);
    };
    const close = () => {
      sims.forEach((s) => s.destroy());
      document.removeEventListener('keydown', onKey, true);
      untrack();
      root.remove();
      resolve();
    };
    const untrack = trackOverlay(close);
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    document.addEventListener('keydown', onKey, true);
    root.addEventListener('click', (e) => {
      const tab = e.target.closest('.manual-tab');
      const go = e.target.closest('[data-go]');
      if (tab) { sfx.play('click'); show(tab.dataset.id); }
      else if (go) { sfx.play('click'); show(go.dataset.go); }
      if (e.target.closest('.manual-close') || e.target === root) close();
      if (e.target.closest('.manual-print')) window.print();
    });
    document.getElementById('overlays').append(root);
    show(chapterId);
  });
}

/**
 * Shows the card of one lesson.
 * @returns {Promise<void>} resolves when the player closes the card
 */
export async function openLesson(lessonId) {
  const lesson = LESSONS[lessonId];
  if (!lesson) return;
  const body = el('<div class="doc lesson"></div>');
  const sims = renderBlocks(lesson.blocks, body);
  const more = el(`<p class="lesson-more"><button class="link-btn">Víc o tom v příručce</button></p>`);
  body.append(more);
  const modal = openModal({
    tag: lesson.tag,
    // A title written in small letters is a word of the language: show it as code.
    title: formatText(/^[a-zěščřžýáíéúůďťňó ]+$/.test(lesson.title) ? `\`${lesson.title}\`` : lesson.title),
    body,
    wide: true,
    className: 'lesson-modal',
    buttons: [{ label: 'Rozumím!', kind: 'green', value: 'ok', autofocus: true }],
  });
  let wantMore = false;
  more.querySelector('button').addEventListener('click', () => { wantMore = true; modal.close('more'); });
  await modal;
  sims.forEach((s) => s.destroy());
  if (wantMore) {
    await openManual(lesson.more);
    await openLesson(lessonId);
  }
}
