// The first screen: the name of the game, the robot in 3D behind it, and the
// place where the player names and colors the robot.

import { LEVELS } from '../game/levels.js';
import { World } from '../game/world.js';
import { ROBOT_COLORS } from '../render/themes.js';
import { el, openModal } from './dialogs.js';
import { icons } from './icons.js';
import { openManual } from './manual.js';
import { sfx } from '../audio.js';

// A small island shown behind the title.
const SHOWCASE = [
  ' .*. ',
  '.....',
  '*.^.G',
  '.....',
  ' .#. ',
];

const STORY = [
  'Jsem průzkumník. Vydal jsem se prozkoumat cizí planetu, jenže jsem zabloudil.',
  'Moje raketa čeká daleko, až na vrcholu sopky. Cesta k ní vede přes louku, poušť a led.',
  'Sám nic neumím. Poslouchám jen příkazy. <b>Napíšeš mi je ty?</b>',
];

export class TitleScreen {
  constructor(app) { this.app = app; }

  mount(root) {
    const { app } = this;
    const p = app.progress;
    document.body.dataset.mode = 'title';
    const started = p.data.started;
    this.root = el(`
      <div class="title-screen">
        <div class="title-card">
          <div class="logo" aria-label="Robotí výprava"><span class="logo-top">Robotí</span><span class="logo-main">výprava</span></div>
          <p class="tagline">Nauč se programovat a doveď robota domů.</p>
          <div class="robot-setup">
            <label class="name-field"><span>Jméno robota</span>
              <input class="robot-name" maxlength="14" spellcheck="false" autocomplete="off"></label>
            <div class="swatches" role="group" aria-label="Barva robota">
              ${ROBOT_COLORS.map((c) => `<button class="swatch" data-color="${c}" style="--c:${c}" aria-label="Barva ${c}"></button>`).join('')}
            </div>
          </div>
          <div class="title-actions">
            <button class="btn green big" data-act="play">${icons.play}<span>${started ? 'Pokračovat' : 'Hrát'}</span></button>
            <div class="title-row">
              <button class="btn plain" data-act="map" ${started ? '' : 'hidden'}>${icons.map}<span>Mapa</span></button>
              <button class="btn plain" data-act="manual">${icons.book}<span>Příručka</span></button>
              <button class="icon-btn" data-act="sound" title="Zvuk" aria-label="Zvuk"></button>
            </div>
          </div>
          <div class="title-progress" ${started ? '' : 'hidden'}>
            <span>${icons.star}<b>${p.totalStars()}</b> / ${LEVELS.length * 3}</span>
            <span>${icons.flag}<b>${p.doneCount()}</b> / ${LEVELS.length} úrovní</span>
          </div>
        </div>
      </div>`);
    root.append(this.root);

    const name = this.root.querySelector('.robot-name');
    name.value = p.data.robot.name;
    name.addEventListener('input', () => { p.data.robot.name = name.value.trim() || 'Karel'; p.save(); });
    this.root.addEventListener('click', (e) => this.onClick(e));
    this.markColor();
    this.updateSound();

    const view = app.view;
    view.onSound = () => {};
    view.onFrame = () => {};
    view.setRobotColor(p.data.robot.color);
    this.onResize = () => view.setShift(window.innerWidth > 900 ? Math.min(270, window.innerWidth * 0.19) : 0);
    window.addEventListener('resize', this.onResize);
    this.onResize();
    view.load(new World(SHOWCASE), { themeId: 'louka', seed: 'title', intro: true });
    view.autoRotate = true;
    view.start();
    // The robot looks around while it waits.
    this.timer = setInterval(() => {
      if (document.hidden) return;
      const r = Math.random();
      if (r < 0.45) view.animTurn(Math.random() < 0.5 ? -1 : 1, 0.5);
      else if (r < 0.7) view.robot.flashFace('happy', 1.2, view.time);
      else view.animJump({ x: view.pose.x, y: view.pose.y }, { x: view.pose.x, y: view.pose.y }, 0.45);
    }, 2600);
  }

  unmount() {
    clearInterval(this.timer);
    window.removeEventListener('resize', this.onResize);
    this.app.view.setShift(0);
    this.app.view.cancel();
    this.app.view.autoRotate = false;
    this.root.remove();
  }

  markColor() {
    const color = this.app.progress.data.robot.color;
    for (const s of this.root.querySelectorAll('.swatch')) s.classList.toggle('is-on', s.dataset.color === color);
  }

  updateSound() {
    const on = this.app.progress.data.settings.sound;
    const btn = this.root.querySelector('[data-act="sound"]');
    btn.innerHTML = on ? icons.sound : icons.mute;
    btn.classList.toggle('is-off', !on);
  }

  async onClick(e) {
    sfx.unlock();
    const { app } = this;
    const p = app.progress;
    const swatch = e.target.closest('.swatch');
    if (swatch) {
      p.data.robot.color = swatch.dataset.color;
      p.save();
      app.view.setRobotColor(swatch.dataset.color);
      app.view.robot.flashFace('happy', 1, app.view.time);
      sfx.play('pick');
      this.markColor();
      return;
    }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    sfx.play('click');
    if (act === 'manual') openManual();
    else if (act === 'map') app.go('map');
    else if (act === 'sound') { app.toggleSound(); this.updateSound(); } else if (act === 'play') {
      if (!p.data.started) {
        const ok = await openModal({
          tag: 'Příběh', title: `Ahoj! Já jsem ${escapeHtml(p.data.robot.name)}.`,
          body: `<div class="story">${STORY.map((s) => `<p>${s}</p>`).join('')}</div>`,
          buttons: [{ label: 'Jdeme na to!', kind: 'green', icon: icons.play, value: true, autofocus: true }],
        });
        if (!ok) return;
        p.data.started = true;
        p.markSeen('world:louka');
        p.save();
      }
      app.go('game', { levelId: p.currentLevel().id });
    }
  }
}

function escapeHtml(text) {
  return text.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
}
