// Modal dialogs.

import { sfx } from '../audio.js';

const root = () => document.getElementById('overlays');

// Everything that is open over the screen: dialogs, the handbook, tutorial pointers.
// Each entry is a function that closes one of them.
const openOverlays = new Set();

/** Remembers an open overlay. @returns {() => void} call it when the overlay closes */
export function trackOverlay(close) {
  openOverlays.add(close);
  return () => openOverlays.delete(close);
}

// Closes everything that is open. Used when the game switches to another screen.
export function closeOverlays() {
  for (const close of [...openOverlays]) close();
}

// Creates a DOM element from an HTML string.
export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

/**
 * Opens a dialog.
 * @param {object} o
 *   tag      small label above the title
 *   title    headline
 *   body     HTML string or DOM element
 *   buttons  [{ label, kind ('green', 'plain', …), icon, value, autofocus }]
 *   wide     wider dialog
 *   closable false = the player cannot close it with Esc or a click outside
 *   className extra class on the dialog
 * @returns {Promise<any> & {close: (value:any) => void, element: HTMLElement}}
 *   resolves with the value of the clicked button, or with null when the
 *   player closed the dialog with Esc or a click outside
 */
export function openModal({ tag = '', title = '', body = '', buttons = [], wide = false, closable = true, className = '' }) {
  const back = el(`
    <div class="modal-back">
      <div class="modal ${wide ? 'wide' : ''} ${className}" role="dialog" aria-modal="true">
        <div class="modal-head"><div>${tag ? `<span class="modal-tag">${tag}</span>` : ''}<h2>${title}</h2></div></div>
        <div class="modal-body"></div>
        <div class="modal-foot"></div>
      </div>
    </div>`);
  const bodyEl = back.querySelector('.modal-body');
  if (typeof body === 'string') bodyEl.innerHTML = body;
  else bodyEl.append(body);
  if (!title && !tag) back.querySelector('.modal-head').remove();

  let finish;
  const promise = new Promise((resolve) => { finish = resolve; });
  const previous = document.activeElement;
  const close = (value) => {
    document.removeEventListener('keydown', onKey, true);
    untrack();
    back.remove();
    previous?.focus?.();
    finish(value);
  };
  const onKey = (e) => {
    if (e.key === 'Escape' && closable) { e.stopPropagation(); close(null); }
  };
  const untrack = trackOverlay(() => close(null));
  document.addEventListener('keydown', onKey, true);
  back.addEventListener('pointerdown', (e) => { if (e.target === back && closable) close(null); });

  const foot = back.querySelector('.modal-foot');
  for (const b of buttons) {
    const btn = el(`<button class="btn ${b.kind ?? ''}">${b.icon ?? ''}<span>${b.label}</span></button>`);
    btn.addEventListener('click', () => { sfx.play('click'); close(b.value); });
    foot.append(btn);
    if (b.autofocus) setTimeout(() => btn.focus(), 30);
  }
  if (!buttons.length) foot.remove();

  root().append(back);
  promise.close = close;
  promise.element = back.querySelector('.modal');
  return promise;
}

// A yes / no question. Resolves with true or false.
export function confirmDialog({ title, text, yes = 'Ano', no = 'Ne', kind = 'red' }) {
  return openModal({
    title, body: `<p>${text}</p>`,
    buttons: [{ label: no, kind: 'plain', value: false }, { label: yes, kind, value: true, autofocus: true }],
  }).then(Boolean);
}
