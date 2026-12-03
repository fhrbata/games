// Tutorial pointers: the screen goes dark, one thing stays lit, and a bubble
// next to it explains what it is.

import { el, trackOverlay } from './dialogs.js';
import { formatText } from './manual.js';
import { sfx } from '../audio.js';

/**
 * Shows the steps one after another.
 * @param {Array<{target: Element | (() => {x:number, y:number, r:number}), text: string, button?: string}>} steps
 *   target = an element, or a function that returns a circle on the screen
 *            (center x, y and radius r in px). The function is asked again on
 *            every frame, so the light follows things that move.
 * @returns {Promise<boolean>} true when the player saw all steps, false when they skipped
 */
export function coach(steps) {
  return new Promise((resolve) => {
    const root = el(`
      <div class="coach">
        <div class="coach-hole"></div>
        <div class="coach-bubble" role="dialog" aria-live="polite">
          <div class="coach-text"></div>
          <div class="coach-foot">
            <button class="link-btn coach-skip">Přeskočit</button>
            <span class="coach-dots"></span>
            <button class="btn small green coach-next"></button>
          </div>
        </div>
      </div>`);
    const hole = root.querySelector('.coach-hole');
    const bubble = root.querySelector('.coach-bubble');
    const text = root.querySelector('.coach-text');
    const next = root.querySelector('.coach-next');
    const dots = root.querySelector('.coach-dots');
    let index = 0;
    let raf = 0;

    const rectOf = (target) => {
      if (typeof target === 'function') {
        const c = target();
        return { left: c.x - c.r, top: c.y - c.r, width: c.r * 2, height: c.r * 2, round: true };
      }
      const r = target.getBoundingClientRect();
      return { left: r.left - 6, top: r.top - 6, width: r.width + 12, height: r.height + 12, round: false };
    };

    const place = () => {
      const step = steps[index];
      const r = rectOf(step.target);
      Object.assign(hole.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, borderRadius: r.round ? '50%' : '18px' });
      // Put the bubble where there is the most room.
      const bw = bubble.offsetWidth, bh = bubble.offsetHeight, gap = 18;
      const vw = window.innerWidth, vh = window.innerHeight;
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let x, y, side;
      if (r.left - gap - bw > 12 && (vw - (r.left + r.width) < bw + gap + 12 || cx > vw * 0.6)) { side = 'left'; x = r.left - gap - bw; y = cy - bh / 2; }
      else if (vw - (r.left + r.width) - gap - bw > 12) { side = 'right'; x = r.left + r.width + gap; y = cy - bh / 2; }
      else if (r.top - gap - bh > 12) { side = 'top'; x = cx - bw / 2; y = r.top - gap - bh; }
      else { side = 'bottom'; x = cx - bw / 2; y = r.top + r.height + gap; }
      x = Math.min(vw - bw - 12, Math.max(12, x));
      y = Math.min(vh - bh - 12, Math.max(12, y));
      bubble.dataset.side = side;
      bubble.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
      raf = requestAnimationFrame(place);
    };

    const show = () => {
      const step = steps[index];
      text.innerHTML = formatText(step.text);
      next.textContent = step.button ?? (index === steps.length - 1 ? 'Jdu na to!' : 'Dál');
      dots.innerHTML = steps.length > 1 ? steps.map((_, i) => `<i class="${i === index ? 'is-on' : ''}"></i>`).join('') : '';
      bubble.classList.remove('is-in');
      void bubble.offsetWidth;
      bubble.classList.add('is-in');
      next.focus();
    };

    const finish = (done) => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKey, true);
      untrack();
      root.remove();
      resolve(done);
    };
    const untrack = trackOverlay(() => finish(false));
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); finish(false); } };
    document.addEventListener('keydown', onKey, true);
    next.addEventListener('click', () => {
      sfx.play('click');
      if (++index >= steps.length) finish(true);
      else show();
    });
    root.querySelector('.coach-skip').addEventListener('click', () => finish(false));

    document.getElementById('overlays').append(root);
    show();
    place();
  });
}
