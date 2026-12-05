// The screen where a level is played: the 3D world on the left, the task, the
// editor and the buttons on the right. It runs the program step by step and
// tells the 3D view what to show.

import { World } from '../game/world.js';
import { Session, countStars } from '../game/session.js';
import { parse } from '../lang/parser.js';
import { LEVELS, WORLDS, getLevel, getWorld, knownWords, nextLevel } from '../game/levels.js';
import { CHEERS, commandsWord, crystalsWord, failureText } from '../game/texts.js';
import { ACTIONS, KEYWORDS, SENSORS, labelOf } from '../lang/words.js';
import { collectDefs, highlight } from '../lang/highlight.js';
import { q } from '../lang/errors.js';
import { CodeEditor } from './editor.js';
import { confirmDialog, el, openModal } from './dialogs.js';
import { icons, starsHtml } from './icons.js';
import { formatText, openLesson, openManual } from './manual.js';
import { coach } from './coach.js';
import { openEnding } from './ending.js';
import { worldArt } from './art.js';
import { sfx } from '../audio.js';

// Seconds for one step of the robot: slow, normal, fast. Slow enough that a child
// can follow the robot and the line of the program that runs.
const SPEEDS = [1.4, 0.7, 0.22];
const SPEED_NAMES = ['Pomalu', 'Normálně', 'Rychle'];

// Small examples for the "Robot umí" chips.
const EXAMPLES = {
  krok: 'krok', vlevo: 'vlevo', vpravo: 'vpravo', seber: 'seber', skoc: 'skoč',
  opakuj: 'opakuj 3\n  krok\nkonec', konec: 'opakuj 3\n  krok\nkonec',
  dokud: 'dokud není zeď\n  krok\nkonec', je: 'když je krystal\n  seber\nkonec', neni: 'dokud není zeď\n  krok\nkonec',
  kdyz: 'když je krystal\n  seber\nkonec', jinak: 'když je díra\n  skoč\njinak\n  krok\nkonec',
  prikaz: 'příkaz otočka\n  vlevo\n  vlevo\nkonec\n\notočka',
  zed: 'dokud není zeď\n  krok\nkonec', volno: 'když je volno\n  krok\nkonec', dira: 'když je díra\n  skoč\nkonec',
  krystal: 'když je krystal\n  seber\nkonec', cil: 'dokud není cíl\n  krok\nkonec',
  cervena: 'když je červená\n  vlevo\nkonec', modra: 'když je modrá\n  vpravo\nkonec',
};
const CHAPTER = { opakuj: 'opakuj', konec: 'opakuj', dokud: 'dokud', kdyz: 'kdyz', jinak: 'kdyz', prikaz: 'prikaz', je: 'podminky', neni: 'podminky' };

const GOAL_NAME = { portal: 'Doveď robota k portálu', rocket: 'Doveď robota k raketě', station: 'Doveď robota domů' };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class GameScreen {
  constructor(app) {
    this.app = app;
    this.onKey = this.onKey.bind(this);
  }

  // ───────────────────────── building the screen ─────────────────────────

  mount(root, { levelId }) {
    const { app } = this;
    this.level = getLevel(levelId) ?? LEVELS[0];
    const level = this.level;
    const world = getWorld(level.world);
    this.state = 'idle';     // idle | running | paused | ended | won
    this.stepping = false;
    this.token = 0;          // changes when a run is stopped, so old loops end
    this.mapIndex = 0;
    this.fails = 0;
    this.hintsShown = 1;
    this.alive = true;
    document.body.dataset.mode = 'game';

    const hasCrystals = level.maps.some((m) => /[*2-9]/.test(m.join('')));
    this.hasCrystals = hasCrystals;
    const goals = [`<li data-goal="goal">${icons.star}<span>${level.sandbox ? 'Zkoušej, co chceš' : GOAL_NAME[level.goal ?? 'portal']}</span></li>`];
    if (hasCrystals && !level.sandbox) goals.push(`<li data-goal="crystals">${icons.star}<span>Seber všechny krystaly${level.needAll ? ' (odemknou cíl)' : ''}</span></li>`);
    if (level.par) goals.push(`<li data-goal="par">${icons.star}<span>Napiš nejvýše ${level.par} ${commandsWord(level.par)}</span></li>`);

    this.root = el(`
      <div class="game">
        <div class="scene-ui">
          <div class="topbar">
            <button class="icon-btn" data-act="map" title="Zpět na mapu" aria-label="Zpět na mapu">${icons.left}</button>
            <div class="level-pill">
              <span class="level-world">${level.sandbox ? 'Volné programování' : `${world.name} · ${level.number}`}</span>
              <span class="level-title">${level.title}</span>
            </div>
            <span class="topbar-gap"></span>
            <div class="map-tabs" ${level.maps.length > 1 ? '' : 'hidden'}>
              <span>Mapa</span>${level.maps.map((_, i) => `<button class="map-tab" data-map="${i}">${i + 1}</button>`).join('')}
            </div>
            <div class="crystal-count" ${hasCrystals ? '' : 'hidden'} title="Sebrané krystaly">${icons.crystal}<b>0</b><span>/ 0</span></div>
            <button class="icon-btn" data-act="camera" title="Vrátit pohled" aria-label="Vrátit pohled">${icons.camera}</button>
            <button class="icon-btn" data-act="manual" title="Příručka" aria-label="Příručka">${icons.book}</button>
            <button class="icon-btn" data-act="sound" title="Zvuk" aria-label="Zvuk"></button>
          </div>
          <div class="bubble" hidden><div class="bubble-text"></div></div>
          <div class="banner" hidden></div>
        </div>
        <aside class="panel">
          <section class="task">
            <div class="task-head">
              <h2>Úkol</h2>
              <span class="best-stars" title="Tvůj nejlepší výsledek"></span>
              ${level.lesson ? `<button class="link-btn" data-act="lesson">Zopakovat lekci</button>` : ''}
            </div>
            <p class="task-text">${formatText(level.task)}</p>
            <ul class="goals">${goals.join('')}</ul>
          </section>
          <section class="knows">
            <span class="knows-title">Robot umí</span>
            <div class="chips"></div>
            <button class="link-btn chips-more" data-act="chips" hidden></button>
          </section>
          <section class="editor-host"></section>
          <div class="statusbar">
            <span class="count"></span>
            <span class="statusbar-gap"></span>
            <span class="state-label"></span>
            ${level.starter ? '<button class="link-btn starter-btn" data-act="starter">Vrátit původní program</button>' : ''}
            <button class="link-btn" data-act="format">Formátovat</button>
          </div>
          <div class="message" hidden></div>
          <div class="controls">
            <button class="btn green run" data-act="run"></button>
            <button class="btn step" data-act="step" title="Udělá jen jeden příkaz a počká">${icons.step}<span>Po jednom</span></button>
            <button class="btn plain reset" data-act="reset" title="Vrátí robota na začátek">${icons.reset}<span>Na start</span></button>
            <span class="controls-gap"></span>
            <div class="speed" role="group" aria-label="Rychlost">
              ${SPEEDS.map((_, i) => `<button class="speed-btn" data-speed="${i}" title="${SPEED_NAMES[i]}" aria-label="${SPEED_NAMES[i]}">${icons['speed' + (i + 1)]}</button>`).join('')}
            </div>
            <button class="btn yellow small hint" data-act="hint" ${level.hints.length ? '' : 'hidden'}>${icons.bulb}<span>Nápověda</span></button>
          </div>
        </aside>
      </div>`);
    root.append(this.root);
    const $ = (sel) => this.root.querySelector(sel);
    this.ui = {
      bubble: $('.bubble'), bubbleText: $('.bubble-text'), banner: $('.banner'), message: $('.message'), count: $('.count'),
      stateLabel: $('.state-label'), run: $('.run'), step: $('.step'), reset: $('.reset'), hint: $('.hint'), chips: $('.chips'),
      crystals: $('.crystal-count'), tabs: [...this.root.querySelectorAll('.map-tab')], sound: $('[data-act="sound"]'),
      speedBtns: [...this.root.querySelectorAll('.speed-btn')], goals: $('.goals'), best: $('.best-stars'), panel: $('.panel'),
      speed: $('.speed'), mapTabs: $('.map-tabs'),
    };

    this.buildChips();
    this.editor = new CodeEditor($('.editor-host'), {
      onChange: () => this.onCodeChange(),
      onRun: () => this.pressRun(),
      onLocked: () => this.nudgeReset(),
      placeholder: 'Sem napiš program pro robota…',
      words: this.completionWords(),
    });
    this.editor.value = app.progress.code(level.id) ?? level.starter ?? '';

    this.root.addEventListener('click', (e) => this.onClick(e));
    document.addEventListener('keydown', this.onKey);

    const view = app.view;
    view.onSound = (name) => sfx.play(name);
    view.onFrame = () => this.placeBubble();
    view.autoRotate = false;
    view.setRobotColor(app.progress.data.robot.color);
    this.setSpeed(app.progress.data.settings.speed ?? 1, false);
    this.loadMap(0, true);
    view.start();
    this.updateSound();
    this.updateCount();
    this.updateBest();
    this.setState('idle');
    this.startLevel();
  }

  unmount() {
    this.alive = false;
    this.token++;
    this.app.view.cancel();
    this.app.view.onFrame = () => {};
    this.saveCode();
    document.removeEventListener('keydown', this.onKey);
    this.chipsObserver?.disconnect();
    this.closePopover();
    this.root.remove();
  }

  // The words the robot knows in this level, as [word, kind] in the order of the "Robot umí" list.
  knownList() {
    const level = this.level;
    const known = new Set(knownWords(level));
    const allowed = new Set(level.actions);
    const list = [];
    for (const w of Object.keys(ACTIONS)) if (allowed.has(w) && (known.has(w) || level.sandbox)) list.push([w, 'act']);
    const blocks = ['opakuj', 'dokud', 'kdyz', 'jinak', 'prikaz'].filter((w) => known.has(w));
    for (const w of blocks) list.push([w, 'kw']);
    if (blocks.length) list.push(['konec', 'kw']);
    if (known.has('dokud') || known.has('kdyz')) list.push(['je', 'kw'], ['neni', 'kw']);
    for (const w of Object.keys(SENSORS)) if (known.has(w)) list.push([w, 'sens']);
    return list;
  }

  // The words that the editor offers while the player types: the "Robot umí" list, and "krát" for "opakuj".
  completionWords() {
    const list = this.knownList();
    if (list.some(([w]) => w === 'opakuj')) list.push(['krat', 'kw']);
    return list.map(([w, kind]) => ({ norm: w, label: labelOf(w), kind, desc: (ACTIONS[w] ?? KEYWORDS[w] ?? SENSORS[w]).desc }));
  }

  // The chips that show which words the robot knows in this level.
  buildChips() {
    const fresh = new Set(this.level.teaches ?? []);
    const list = this.knownList();
    const justLearned = (w) => fresh.has(w) || (w === 'konec' && fresh.has('opakuj')) || ((w === 'je' || w === 'neni') && fresh.has('dokud'));
    // New words go first, so they are seen even when the list is folded.
    list.sort((a, b) => Number(justLearned(b[0])) - Number(justLearned(a[0])));
    this.ui.chips.innerHTML = list.map(([w, kind]) => `<button class="chip chip-${kind} ${justLearned(w) ? 'is-new' : ''}" data-word="${w}">${labelOf(w)}</button>`).join('');
    this.chipsOpen = false;
    this.chipsObserver = new ResizeObserver(() => this.foldChips());
    this.chipsObserver.observe(this.ui.chips);
  }

  // A long list of words is folded to two rows. A button unfolds it.
  foldChips() {
    const box = this.ui.chips;
    const more = this.root.querySelector('.chips-more');
    box.classList.toggle('is-folded', !this.chipsOpen);
    const chips = [...box.children];
    const hidden = this.chipsOpen ? 0 : chips.filter((c) => c.offsetTop >= box.clientHeight - 4).length;
    more.hidden = !this.chipsOpen && hidden === 0;
    more.textContent = this.chipsOpen ? 'Méně slov' : `Ještě ${hidden} ${hidden === 1 ? 'slovo' : hidden < 5 ? 'slova' : 'slov'}`;
  }

  async startLevel() {
    const { app, level } = this;
    const p = app.progress;
    const world = getWorld(level.world);
    this.busy = true;
    await sleep(350);
    if (!this.alive) return;
    if (!level.sandbox && level.number === 1 && !p.hasSeen('world:' + world.id)) {
      p.markSeen('world:' + world.id);
      await openModal({
        tag: `Svět ${WORLDS.indexOf(world) + 1}`,
        title: world.name,
        body: `<div class="story"><div class="story-art world-${world.id}">${worldArt(world.id)}</div><p>${world.story}</p></div>`,
        buttons: [{ label: 'Jdeme na to!', kind: 'green', value: true, autofocus: true }],
      });
    }
    if (!this.alive) return;
    if (level.lesson && !p.hasSeen('lesson:' + level.lesson)) {
      p.markSeen('lesson:' + level.lesson);
      await openLesson(level.lesson);
    }
    if (!this.alive) return;
    this.say(level.intro, 6000);
    await this.showTips();
    this.busy = false;
    if (this.alive) this.editor.focus();
  }

  // One-time pointers that explain parts of the screen.
  async showTips() {
    const { level, ui, app } = this;
    const p = app.progress;
    const view = app.view;
    const onScene = (pos, r) => () => {
      const box = view.container.getBoundingClientRect();
      const s = pos();
      return { x: box.left + s.x, y: box.top + s.y, r };
    };
    const TIPS = {
      'louka-1': () => [
        { target: onScene(() => view.robotScreenPos(0.55), 78), text: 'Tohle je tvůj robot. Udělá přesně to, co mu napíšeš.' },
        { target: onScene(() => view.cellScreenPos(view.world.goal.x, view.world.goal.y, 0.6), 78), text: 'A tohle je portál. Tam se robot potřebuje dostat.' },
        { target: this.editor.root, text: 'Sem se píše program. Klikni sem a napiš třikrát pod sebe `krok`.' },
        { target: ui.run, text: 'Až budeš mít program napsaný, stiskni **Spustit**. A sleduj robota!' },
      ],
      'louka-2': () => [
        { target: ui.step, text: 'Tlačítko **Po jednom** udělá vždycky jen jeden příkaz a počká. Hodí se, když hledáš chybu.' },
        { target: ui.speed, text: 'Tady si nastavíš, jak rychle robot jede.' },
      ],
      'louka-5': () => [{ target: ui.goals, text: 'Tady vidíš úkoly. Když splníš všechny, získáš tři hvězdy.' }],
      'poust-1': () => [{ target: ui.count, text: 'Tady vidíš, kolik příkazů má tvůj program. V poušti se jich do robota vejde jen pár.' }],
      'led-1': () => [{ target: ui.mapTabs, text: 'Tahle úroveň má tři mapy. Tady si je můžeš prohlédnout. Program musí projít všechny.' }],
    };
    const make = TIPS[level.id];
    if (!make || p.hasSeen('tips:' + level.id)) return;
    p.markSeen('tips:' + level.id);
    await sleep(900); // let the level appear first
    if (!this.alive) return;
    this.hideBubble();
    await coach(make());
    if (this.alive) this.say(level.intro, 5000);
  }

  // ───────────────────────── input ─────────────────────────

  onClick(e) {
    sfx.unlock();
    const chip = e.target.closest('.chip');
    if (chip) { this.openPopover(chip); return; }
    this.closePopover();
    const tab = e.target.closest('.map-tab');
    if (tab) { this.pickMap(Number(tab.dataset.map)); return; }
    const speed = e.target.closest('.speed-btn');
    if (speed) { sfx.play('click'); this.setSpeed(Number(speed.dataset.speed)); return; }
    const fix = e.target.closest('[data-fix]');
    if (fix) { this.applyFix(); return; }
    const jump = e.target.closest('[data-line]');
    if (jump) { this.editor.reveal(Number(jump.dataset.line)); this.editor.focus(); return; }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    if (act !== 'run' && act !== 'step') sfx.play('click');
    switch (act) {
      case 'run': this.pressRun(); break;
      case 'step': this.pressStep(); break;
      case 'reset': this.resetRun(); this.editor.focus(); break;
      case 'hint': this.openHints(); break;
      case 'map': this.app.go('map'); break;
      case 'camera': this.app.view.resetCamera(); break;
      case 'manual': this.pauseForOverlay(() => openManual()); break;
      case 'lesson': this.pauseForOverlay(() => openLesson(this.level.lesson)); break;
      case 'sound': this.app.toggleSound(); this.updateSound(); break;
      case 'starter': this.restoreStarter(); break;
      case 'format': this.editor.formatCode(); break;
      case 'chips': this.chipsOpen = !this.chipsOpen; this.foldChips(); break;
      default:
    }
  }

  // The player types while the program runs or is paused. Show what to press.
  nudgeReset() {
    this.ui.stateLabel.textContent = 'Chceš psát? Stiskni Na start.';
    this.ui.reset.classList.remove('is-nudge');
    void this.ui.reset.offsetWidth;
    this.ui.reset.classList.add('is-nudge');
  }

  async restoreStarter() {
    const yes = await confirmDialog({
      title: 'Vrátit původní program?',
      text: 'Tvůj program v téhle úrovni se smaže a vrátí se ten, který tu byl na začátku.',
      yes: 'Ano, vrátit', no: 'Ne',
    });
    if (!yes || !this.alive) return;
    this.resetRun();
    this.editor.value = this.level.starter;
    this.onCodeChange();
    this.editor.focus();
  }

  onKey(e) {
    if (document.getElementById('overlays').childElementCount) return;
    if (e.key === 'Escape' && (this.state === 'running' || this.state === 'paused')) { e.preventDefault(); this.resetRun(); this.editor.focus(); }
    if (e.key === 'F9') { e.preventDefault(); this.pressRun(); }
    if (e.key === 'F10') { e.preventDefault(); this.pressStep(); }
  }

  async pauseForOverlay(open) {
    if (this.state === 'running') this.pause();
    await open();
  }

  onCodeChange() {
    this.updateCount();
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.saveCode(), 500);
    // After a finished run the robot stays where it ended. Typing puts it back.
    if (this.state === 'ended' || this.state === 'won') this.resetRun();
    else { this.clearMessage(); this.editor.setErrorLine(null); }
  }

  saveCode() {
    clearTimeout(this.saveTimer);
    if (this.editor) this.app.progress.setCode(this.level.id, this.editor.value);
  }

  setSpeed(index, save = true) {
    this.speed = Math.min(SPEEDS.length - 1, Math.max(0, index));
    this.app.view.setSpeed(SPEEDS[this.speed]);
    this.ui.speedBtns.forEach((b, i) => b.classList.toggle('is-on', i === this.speed));
    if (save) { this.app.progress.data.settings.speed = this.speed; this.app.progress.save(); }
  }

  updateSound() {
    const on = this.app.progress.data.settings.sound;
    this.ui.sound.innerHTML = on ? icons.sound : icons.mute;
    this.ui.sound.classList.toggle('is-off', !on);
  }

  // ───────────────────────── small parts of the screen ─────────────────────────

  updateCount() {
    const { level } = this;
    const known = knownWords(level);
    const constructs = ['opakuj', 'dokud', 'kdyz', 'prikaz'].filter((c) => known.includes(c));
    const { program } = parse(this.editor.value, { actions: level.actions, constructs });
    const limit = level.maxCommands ?? null;
    const el_ = this.ui.count;
    if (!program) {
      el_.innerHTML = limit ? `Příkazů: <b>?</b> / ${limit}` : 'Příkazů: <b>?</b>';
      el_.classList.remove('is-over');
      return;
    }
    const n = program.count;
    el_.innerHTML = limit ? `Příkazů: <b>${n}</b> / ${limit}` : `Příkazů: <b>${n}</b>`;
    el_.classList.toggle('is-over', Boolean(limit) && n > limit);
    el_.title = limit ? `Program tu smí mít nejvýše ${limit} ${commandsWord(limit)}.` : 'Tolik příkazů má tvůj program.';
  }

  updateBest() {
    const p = this.app.progress;
    this.ui.best.innerHTML = p.isDone(this.level.id) ? starsHtml(p.stars(this.level.id)) : '';
  }

  updateHud() {
    const w = this.world;
    const shown = this.ui.crystals.querySelector('b');
    if (w.collected > Number(shown.textContent)) {
      shown.classList.remove('is-pop');
      void shown.offsetWidth;
      shown.classList.add('is-pop');
    }
    shown.textContent = w.collected;
    this.ui.crystals.querySelector('span').textContent = `/ ${w.total}`;
    this.ui.crystals.classList.toggle('is-full', w.total > 0 && w.collected >= w.total);
    this.ui.tabs.forEach((t, i) => {
      t.classList.toggle('is-on', i === this.mapIndex);
      t.classList.toggle('is-done', this.state !== 'idle' && i < this.mapIndex);
    });
  }

  setState(state) {
    this.state = state;
    const running = state === 'running';
    this.ui.run.innerHTML = running ? `${icons.pause}<span>Pauza</span>` : state === 'paused' ? `${icons.play}<span>Pokračovat</span>` : `${icons.play}<span>Spustit</span>`;
    this.ui.run.classList.toggle('orange', running);
    this.ui.run.classList.toggle('green', !running);
    this.ui.reset.disabled = state === 'idle';
    this.editor.setReadOnly(running || state === 'paused');
    this.ui.stateLabel.textContent = running ? 'Program běží…' : state === 'paused' ? 'Pauza' : '';
    this.ui.reset.classList.remove('is-nudge');
    this.root.dataset.state = state;
    this.updateHud();
  }

  // What the robot says, in a bubble above its head.
  say(text, ms = 4500) {
    clearTimeout(this.bubbleTimer);
    this.ui.bubbleText.textContent = text;
    this.ui.bubble.hidden = false;
    this.ui.bubble.classList.remove('is-in');
    void this.ui.bubble.offsetWidth;
    this.ui.bubble.classList.add('is-in');
    this.placeBubble();
    if (ms) this.bubbleTimer = setTimeout(() => this.hideBubble(), ms);
  }

  hideBubble() {
    clearTimeout(this.bubbleTimer);
    this.ui.bubble.hidden = true;
  }

  placeBubble() {
    const b = this.ui.bubble;
    if (b.hidden) return;
    const view = this.app.view;
    const p = view.robotScreenPos(view.robot.root.visible ? 1.3 : 0.4);
    const w = view.container.clientWidth;
    const half = b.offsetWidth / 2;
    const x = Math.min(w - half - 10, Math.max(half + 10, p.x));
    b.style.transform = `translate(${Math.round(x)}px, ${Math.round(Math.max(b.offsetHeight + 70, p.y))}px) translate(-50%, -100%)`;
    b.style.setProperty('--tail', `${Math.round(Math.min(half - 18, Math.max(18 - half, p.x - x)))}px`);
  }

  async banner(text, ms = 1300) {
    const b = this.ui.banner;
    b.textContent = text;
    b.hidden = false;
    b.classList.remove('is-in');
    void b.offsetWidth;
    b.classList.add('is-in');
    await sleep(ms);
    b.hidden = true;
  }

  /**
   * Shows a message under the editor.
   * @param {{kind: 'error'|'fail'|'info'|'ok', title: string, tip?: string, line?: number, fix?: object}} m
   */
  showMessage(m) {
    this.messageFix = m.fix ?? null;
    const lineTag = m.line ? `<button class="msg-line" data-line="${m.line}">řádek ${m.line}</button>` : '';
    const fix = m.fix ? `<button class="btn small green" data-fix="1">Opravit na ${q(m.fix.text)}</button>` : '';
    this.ui.message.className = `message is-${m.kind}`;
    this.ui.message.innerHTML = `
      <div class="msg-icon">${m.kind === 'ok' ? icons.check : m.kind === 'info' ? icons.bulb : '!'}</div>
      <div class="msg-body"><div class="msg-title">${lineTag}<span>${formatText(m.title)}</span></div>${m.tip ? `<div class="msg-tip">${formatText(m.tip)}</div>` : ''}${fix}</div>`;
    this.ui.message.hidden = false;
  }

  clearMessage() {
    this.ui.message.hidden = true;
    this.messageFix = null;
  }

  // Replaces a misspelled word with the word the robot guessed.
  applyFix() {
    const f = this.messageFix;
    if (!f) return;
    this.clearMessage();
    this.editor.setErrorLine(null);
    this.editor.replaceInLine(f.line, f.col, f.endCol, f.text);
    sfx.play('pick');
    this.editor.focus();
  }

  // A small card that explains one word of the language.
  openPopover(chip) {
    const word = chip.dataset.word;
    const same = this.popover?.dataset.word === word;
    this.closePopover();
    if (same) return;
    sfx.play('click');
    const info = ACTIONS[word] ?? KEYWORDS[word] ?? SENSORS[word];
    const example = EXAMPLES[word];
    const chapter = CHAPTER[word] ?? (word in SENSORS ? 'podminky' : 'prikazy');
    const pop = el(`
      <div class="popover" data-word="${word}">
        <div class="popover-word">${formatText('`' + info.label + '`')}</div>
        <p>${info.desc}</p>
        ${example ? `<pre class="code-block">${highlight(example, collectDefs(example))}</pre>` : ''}
        <button class="link-btn">Víc v příručce</button>
      </div>`);
    pop.querySelector('.link-btn').addEventListener('click', () => { this.closePopover(); this.pauseForOverlay(() => openManual(chapter)); });
    document.getElementById('overlays').append(pop);
    const r = chip.getBoundingClientRect();
    const x = Math.min(window.innerWidth - pop.offsetWidth - 12, Math.max(12, r.left + r.width / 2 - pop.offsetWidth / 2));
    pop.style.transform = `translate(${Math.round(x)}px, ${Math.round(r.bottom + 10)}px)`;
    this.popover = pop;
    this.popoverClose = (e) => { if (!e.target.closest('.popover') && !e.target.closest('.chip')) this.closePopover(); };
    setTimeout(() => document.addEventListener('pointerdown', this.popoverClose), 0);
  }

  closePopover() {
    this.popover?.remove();
    this.popover = null;
    if (this.popoverClose) document.removeEventListener('pointerdown', this.popoverClose);
    this.popoverClose = null;
  }

  // ───────────────────────── maps ─────────────────────────

  loadMap(index, intro) {
    const { level } = this;
    this.mapIndex = index;
    this.world = new World(level.maps[index], { needAll: level.needAll });
    this.app.view.load(this.world, { themeId: level.world, seed: `${level.id}:${index}`, goalKind: level.goal ?? 'portal', intro });
    this.updateHud();
  }

  // The player wants to look at another map of the level.
  pickMap(index) {
    if (this.state === 'running' || this.state === 'paused' || index === this.mapIndex) return;
    sfx.play('click');
    this.token++;
    this.editor.clearMarks();
    this.clearMessage();
    this.hideBubble();
    this.loadMap(index, true);
    this.setState('idle');
  }

  // Puts the robot back to the start of the first map.
  resetRun() {
    this.token++;
    this.app.view.cancel();
    this.editor.clearMarks();
    this.clearMessage();
    this.hideBubble();
    if (this.mapIndex !== 0) this.loadMap(0, false);
    else {
      this.world = new World(this.level.maps[0], { needAll: this.level.needAll });
      this.app.view.reset(this.world);
    }
    this.session = null;
    this.setState('idle');
  }

  // ───────────────────────── running a program ─────────────────────────

  pressRun() {
    sfx.unlock();
    if (this.busy) return;
    if (this.state === 'running') { sfx.play('click'); this.pause(); return; }
    if (this.state === 'paused') { sfx.play('click'); this.stepping = false; this.setState('running'); this.loop(); return; }
    this.begin(false);
  }

  pressStep() {
    sfx.unlock();
    if (this.busy) return;
    sfx.play('click');
    if (this.state === 'running') { this.stepping = true; return; }
    if (this.state === 'paused') { this.stepping = true; this.setState('running'); this.loop(); return; }
    this.begin(true);
  }

  pause() {
    if (this.state === 'running') this.setState('paused');
  }

  // Checks the program and starts it from the beginning.
  begin(stepping) {
    const { level } = this;
    this.saveCode();
    this.closePopover();
    this.clearMessage();
    this.hideBubble();
    this.editor.clearMarks();
    const known = knownWords(level);
    const constructs = ['opakuj', 'dokud', 'kdyz', 'prikaz'].filter((c) => known.includes(c));
    const { program, error } = parse(this.editor.value, { actions: level.actions, constructs });
    if (error) { this.showSyntaxError(error); return; }
    if (level.maxCommands && program.count > level.maxCommands) {
      const t = failureText({ code: 'toomany' }, { level, commands: program.count });
      sfx.play('error');
      this.showMessage({ kind: 'error', title: t.title, tip: t.tip });
      this.say(t.say);
      this.ui.count.classList.add('shake');
      setTimeout(() => this.ui.count.classList.remove('shake'), 500);
      return;
    }
    if (this.state !== 'idle' || this.mapIndex !== 0) this.resetRun();
    this.app.view.skipIntro();
    this.program = program;
    this.allCrystals = true;
    this.stepping = stepping;
    this.session = new Session(program, this.world);
    sfx.play('click');
    this.setState('running');
    this.loop();
  }

  showSyntaxError(error) {
    sfx.play('error');
    this.editor.setErrorLine(error.line);
    const fix = error.guess && error.line ? { line: error.line, col: error.col, endCol: error.endCol, text: error.guess } : null;
    this.showMessage({ kind: 'error', title: error.message, tip: error.tip, line: error.line, fix });
    this.say('Tomuhle nerozumím.', 3500);
    this.app.view.robot.flashFace('think', 2.5, this.app.view.time);
  }

  // Runs the program step by step until it ends, is paused or is stopped.
  async loop() {
    const token = ++this.token;
    const view = this.app.view;
    const live = () => token === this.token && this.alive;
    while (live() && this.state === 'running') {
      const frame = this.session.next();
      const ev = frame.event;
      const T = SPEEDS[this.speed];
      if (ev) {
        this.editor.setExecLine(ev.node.line);
        if (ev.type === 'action') {
          await view.play(frame.result);
          if (!live()) return;
          this.updateHud();
        } else if (ev.type === 'test') {
          this.editor.setBadge(ev.node.line, ev.value ? 'ano' : 'ne', ev.value ? 'yes' : 'no');
          sfx.play('tick');
          await view.anim.wait(T * 0.6);
        } else if (ev.type === 'loop') {
          this.editor.setBadge(ev.node.line, `${ev.i}/${ev.n}`, 'count');
          await view.anim.wait(T * 0.35);
        } else await view.anim.wait(T * 0.35);
        if (!live()) return;
      }
      if (frame.done) {
        const again = await this.finish(frame, live);
        if (!again) return;
        continue;
      }
      if (this.stepping) { this.setState('paused'); return; }
    }
  }

  /**
   * The program ended on the current map.
   * @returns {Promise<boolean>} true when the run goes on with the next map
   */
  async finish(frame, live) {
    const { level, app } = this;
    const view = app.view;
    const done = frame.done;
    if (done.status === 'won') {
      const last = this.mapIndex === level.maps.length - 1;
      if (this.world.collected < this.world.total) this.allCrystals = false;
      await view.win(last);
      if (!live()) return false;
      if (!last) {
        this.editor.clearMarks();
        await this.banner(`Mapa ${this.mapIndex + 1} je hotová!`, 900);
        if (!live()) return false;
        this.loadMap(this.mapIndex + 1, true);
        this.updateHud();
        await sleep(1000);
        if (!live()) return false;
        view.skipIntro();
        this.session = new Session(this.program, this.world);
        return true;
      }
      this.setState('won');
      this.editor.setExecLine(null);
      this.onWin();
      return false;
    }

    this.setState('ended');
    if (level.sandbox && done.code === 'notgoal') {
      this.editor.setExecLine(null);
      this.showMessage({ kind: 'ok', title: 'Program doběhl do konce.', tip: 'Zkus ho změnit a pusť ho znovu.' });
      return false;
    }
    const text = failureText(done, { worldId: level.world, result: frame.result, level, commands: this.program.count });
    const line = done.error?.line ?? frame.event?.node.line ?? null;
    this.editor.setExecLine(null);
    if (line) this.editor.setErrorLine(line);
    const where = level.maps.length > 1 ? `Mapa ${this.mapIndex + 1}: ` : '';
    this.showMessage({ kind: 'fail', title: where + text.title, tip: text.tip, line });
    this.say(text.say, 6000);
    if (!frame.result) { sfx.play('fail'); view.robot.setFace('sad'); }
    this.fails++;
    if (this.fails >= 3 && level.hints.length) this.ui.hint.classList.add('is-nudge');
    return false;
  }

  // ───────────────────────── the level is finished ─────────────────────────

  async onWin() {
    const { level, app } = this;
    if (level.sandbox) return;
    const commands = this.program.count;
    const stars = countStars(level, { allCrystals: this.allCrystals, commands });
    const before = app.progress.stars(level.id);
    const { first } = app.progress.complete(level.id, { stars, commands });
    this.updateBest();
    const next = nextLevel(level.id);
    const rows = [`<li class="is-ok">${icons.check}<span>Robot došel do cíle</span></li>`];
    if (this.hasCrystals) {
      rows.push(this.allCrystals
        ? `<li class="is-ok">${icons.check}<span>Všechny krystaly jsou sebrané</span></li>`
        : `<li class="is-miss">${icons.cross}<span>Některé krystaly zůstaly ležet</span></li>`);
    }
    if (level.par) {
      rows.push(commands <= level.par
        ? `<li class="is-ok">${icons.check}<span>Krátký program: ${commands} ${commandsWord(commands)}</span></li>`
        : `<li class="is-miss">${icons.cross}<span>Program má ${commands} ${commandsWord(commands)}. Na hvězdu jich smí být nejvýše ${level.par}.</span></li>`);
    }
    let note = '';
    const newWorld = next && next.world !== level.world ? getWorld(next.world) : null;
    if (first && newWorld) note = `<p class="win-note">Otevřel se nový svět: <b>${newWorld.name}</b>!</p>`;
    else if (stars < 3) note = '<p class="win-note">Chceš všechny tři hvězdy? Zkus to ještě jednou.</p>';
    else if (!first && stars > before) note = '<p class="win-note">Nový rekord!</p>';

    const body = el(`
      <div class="win">
        <div class="win-stars">${[0, 1, 2].map((i) => `<span class="win-star ${i < stars ? 'is-on' : ''}" style="--i:${i}">${icons.star}</span>`).join('')}</div>
        <ul class="win-list">${rows.join('')}</ul>
        ${note}
      </div>`);
    await sleep(350);
    if (!this.alive) return;
    for (let i = 0; i < stars; i++) setTimeout(() => sfx.play('star'), 350 + i * 330);
    const buttons = [
      { label: 'Zkusit znovu', kind: 'plain', icon: icons.reset, value: 'again' },
      { label: 'Mapa', kind: 'plain', icon: icons.map, value: 'map' },
      next ? { label: 'Další úroveň', kind: 'green', icon: icons.right, value: 'next', autofocus: true }
        : { label: 'Konec výpravy', kind: 'green', icon: icons.flag, value: 'end', autofocus: true },
    ];
    const choice = await openModal({
      tag: `${getWorld(level.world).name} · ${level.number}`,
      title: CHEERS[Math.floor(Math.random() * CHEERS.length)],
      body, buttons, closable: false, className: 'win-modal',
    });
    if (!this.alive) return;
    if (choice === 'next') app.go('game', { levelId: next.id });
    else if (choice === 'map') app.go('map');
    else if (choice === 'end') { await openEnding(app); if (this.alive) app.go('map'); } else { this.resetRun(); this.editor.focus(); }
  }

  // ───────────────────────── hints ─────────────────────────

  async openHints() {
    const { level } = this;
    this.ui.hint.classList.remove('is-nudge');
    if (this.state === 'running') this.pause();
    for (;;) {
      const total = level.hints.length;
      const shown = Math.min(this.hintsShown, total + 1);
      const list = level.hints.slice(0, Math.min(shown, total)).map((h, i) => `<li><span class="hint-num">${i + 1}</span><div>${formatText(h)}</div></li>`).join('');
      const solution = shown > total
        ? `<div class="hint-solution"><p>Tady je jedno možné řešení. Přepiš si ho do editoru a pusť ho pomalu, ať vidíš, jak pracuje.</p><pre class="code-block">${highlight(level.solution, collectDefs(level.solution))}</pre></div>`
        : '';
      const buttons = [{ label: 'Zavřít', kind: 'plain', value: 'close' }];
      if (shown < total) buttons.push({ label: 'Další nápověda', kind: 'yellow', icon: icons.bulb, value: 'more', autofocus: true });
      else if (shown === total) buttons.push({ label: 'Ukázat řešení', kind: 'orange', value: 'more' });
      const choice = await openModal({ tag: 'Nápověda', title: level.title, body: `<ol class="hint-list">${list}</ol>${solution}`, buttons, wide: shown > total });
      if (choice !== 'more') break;
      this.hintsShown = shown + 1;
    }
    if (this.alive) this.editor.focus();
  }
}
