// The map of the journey: five worlds and their levels.

import { LEVELS, WORLDS, levelsOf } from '../game/levels.js';
import { confirmDialog, el, openModal } from './dialogs.js';
import { icons, starsHtml } from './icons.js';
import { openManual } from './manual.js';
import { openEnding } from './ending.js';
import { worldArt } from './art.js';
import { sfx } from '../audio.js';

export class MapScreen {
  constructor(app) { this.app = app; }

  mount(root) {
    document.body.dataset.mode = 'map';
    this.app.view.stop();
    this.root = el('<div class="map-screen"></div>');
    root.append(this.root);
    this.root.addEventListener('click', (e) => this.onClick(e));
    this.render();
    // Scroll to the world the player is in.
    const current = this.root.querySelector('.level-btn.is-current');
    current?.closest('.world-card')?.scrollIntoView({ block: 'center' });
  }

  unmount() { this.root.remove(); }

  render() {
    const p = this.app.progress;
    const current = p.currentLevel();
    const allDone = p.doneCount() === LEVELS.length;
    const worlds = WORLDS.map((world, wi) => {
      const levels = levelsOf(world.id);
      const open = p.isUnlocked(levels[0]);
      const stars = levels.reduce((sum, l) => sum + p.stars(l.id), 0);
      const buttons = levels.map((level) => {
        const unlocked = p.isUnlocked(level);
        const done = p.isDone(level.id);
        const cls = !unlocked ? 'is-locked' : done ? 'is-done' : 'is-open';
        const isCurrent = level === current && !allDone;
        return `
          <button class="level-btn ${cls} ${isCurrent ? 'is-current' : ''}" data-level="${level.id}" ${unlocked ? '' : 'disabled'}
            title="${unlocked ? level.title : 'Nejdřív dokonči úroveň před ní'}" aria-label="Úroveň ${level.number}: ${level.title}">
            <span class="level-num">${unlocked ? level.number : icons.lock}</span>
            <span class="level-name">${level.title}</span>
            <span class="level-stars">${done ? starsHtml(p.stars(level.id)) : ''}</span>
          </button>`;
      }).join('');
      return `
        <section class="world-card world-${world.id} ${open ? '' : 'is-closed'}">
          <div class="world-art">${worldArt(world.id)}${open ? '' : `<div class="world-lock">${icons.lock}</div>`}</div>
          <div class="world-body">
            <div class="world-head">
              <span class="world-num">Svět ${wi + 1}</span>
              <h2>${world.name}</h2>
              <span class="world-sub">${world.subtitle}</span>
              <span class="world-stars">${icons.star}<b>${stars}</b> / ${levels.length * 3}</span>
            </div>
            <div class="world-levels">${buttons}</div>
          </div>
        </section>`;
    }).join('');

    this.root.innerHTML = `
      <header class="map-head">
        <button class="icon-btn" data-act="home" title="Na úvod" aria-label="Na úvod">${icons.home}</button>
        <h1>Mapa výpravy</h1>
        <span class="map-total">${icons.star}<b>${p.totalStars()}</b> / ${LEVELS.length * 3}</span>
        <span class="map-gap"></span>
        ${allDone ? `<button class="btn small yellow" data-act="diploma">${icons.flag}<span>Diplom</span></button>` : ''}
        <button class="btn small purple" data-act="sandbox">${icons.pencil}<span>Hřiště</span></button>
        <button class="btn small" data-act="manual">${icons.book}<span>Příručka</span></button>
        <button class="icon-btn" data-act="settings" title="Nastavení" aria-label="Nastavení">${icons.gear}</button>
      </header>
      <div class="map-scroll"><div class="map-list">${worlds}</div></div>`;
  }

  onClick(e) {
    sfx.unlock();
    const level = e.target.closest('.level-btn');
    if (level && !level.disabled) { sfx.play('click'); this.app.go('game', { levelId: level.dataset.level }); return; }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    sfx.play('click');
    if (act === 'home') this.app.go('title');
    else if (act === 'manual') openManual();
    else if (act === 'sandbox') this.app.go('game', { levelId: 'hriste' });
    else if (act === 'diploma') openEnding(this.app);
    else if (act === 'settings') this.openSettings();
  }

  async openSettings() {
    const p = this.app.progress;
    const body = el(`
      <div class="settings">
        <label class="switch-row"><input type="checkbox" data-set="sound" ${p.data.settings.sound ? 'checked' : ''}><span>Zvuky</span></label>
        <label class="switch-row"><input type="checkbox" data-set="unlock" ${p.data.unlockAll ? 'checked' : ''}><span>Odemknout všechny úrovně <small>(pro rodiče)</small></span></label>
        <hr>
        <button class="btn small red" data-set="reset">${icons.trash}<span>Smazat celý postup</span></button>
      </div>`);
    const modal = openModal({ title: 'Nastavení', body, buttons: [{ label: 'Hotovo', kind: 'green', value: true, autofocus: true }] });
    body.addEventListener('change', (e) => {
      const key = e.target.dataset.set;
      if (key === 'sound') this.app.setSound(e.target.checked);
      if (key === 'unlock') { p.data.unlockAll = e.target.checked; p.save(); }
    });
    body.querySelector('[data-set="reset"]').addEventListener('click', async () => {
      const yes = await confirmDialog({
        title: 'Smazat postup?',
        text: 'Smažou se všechny hvězdy i programy, které jsi napsal. Nejde to vrátit.',
        yes: 'Ano, smazat', no: 'Ne, nechat',
      });
      if (yes) { p.reset(); modal.close(true); }
    });
    await modal;
    this.render();
  }
}
