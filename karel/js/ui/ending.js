// The end of the game: a diploma that can be printed.

import { LEVELS } from '../game/levels.js';
import { el, openModal } from './dialogs.js';
import { icons } from './icons.js';
import { sfx } from '../audio.js';

/** @returns {Promise<void>} resolves when the player closes the diploma */
export async function openEnding(app) {
  const p = app.progress;
  const robot = p.data.robot.name || 'Karel';
  const date = new Date().toLocaleDateString('cs-CZ', { day: 'numeric', month: 'long', year: 'numeric' });
  const body = el(`
    <div class="diploma" id="diploma">
      <div class="diploma-top">${icons.star}${icons.star}${icons.star}</div>
      <h3>Diplom</h3>
      <p>Tento diplom získává</p>
      <input class="diploma-name" maxlength="26" placeholder="sem napiš své jméno" value="${(p.data.player ?? '').replace(/"/g, '&quot;')}" aria-label="Tvoje jméno">
      <p>za dokončení <b>Robotí výpravy</b>.</p>
      <p>Robot <b class="diploma-robot"></b> prošel pět světů a je zase doma.<br>Umíš psát příkazy, opakování, podmínky i vlastní příkazy.</p>
      <div class="diploma-stats">
        <span>${icons.star} ${p.totalStars()} z ${LEVELS.length * 3} hvězd</span>
        <span>${icons.flag} ${p.doneCount()} z ${LEVELS.length} úrovní</span>
      </div>
      <p class="diploma-date">${date}</p>
    </div>`);
  const secret = el('<p class="ending-secret">Tajemství na konec: robot umí ještě jeden příkaz. Zkus někdy napsat <code><span class="t-act">tancuj</span></code>.</p>');
  body.querySelector('.diploma-robot').textContent = robot;
  const name = body.querySelector('.diploma-name');
  name.addEventListener('input', () => { p.data.player = name.value; p.save(); });
  const wrap = el('<div></div>');
  wrap.append(body, secret);
  sfx.play('fanfare');
  for (;;) {
    const choice = await openModal({
      tag: 'Konec výpravy', title: 'Dokázal jsi to!', body: wrap, wide: true, closable: false, className: 'ending-modal',
      buttons: [
        { label: 'Vytisknout diplom', kind: 'plain', icon: icons.print, value: 'print' },
        { label: 'Zpět na mapu', kind: 'green', icon: icons.map, value: 'map', autofocus: true },
      ],
    });
    if (choice !== 'print') return;
    document.body.classList.add('print-diploma');
    document.getElementById('overlays').append(body);
    window.print();
    document.body.classList.remove('print-diploma');
    wrap.prepend(body);
  }
}
