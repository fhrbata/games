// Start of the game. Creates the 3D view, loads the saved progress and switches
// between the three screens: title, map and game.
//
// The address after "#" says which screen is open, so the Back button of the
// browser works:
//   #uvod            title screen
//   #mapa            map of the levels
//   #uroven=louka-3  one level
//   #hriste          the free playground

import { GameView } from './render/view.js';
import { CLASSIC_QUALITY, autoQuality, deviceInfo, slowerLevel, toQuality } from './render/quality.js';
import { Progress } from './game/progress.js';
import { getLevel } from './game/levels.js';
import { TitleScreen } from './ui/title-screen.js';
import { MapScreen } from './ui/map-screen.js';
import { GameScreen } from './ui/game-screen.js';
import { closeOverlays } from './ui/dialogs.js';
import { sfx } from './audio.js';

const ui = document.getElementById('ui');
const boot = document.getElementById('boot');

const app = {
  progress: new Progress(),
  view: null,
  screen: null,

  /**
   * Opens a screen.
   * @param {'title'|'map'|'game'} name
   * @param {{levelId?: string}} params
   */
  go(name, params = {}) {
    const hash = name === 'game' ? (params.levelId === 'hriste' ? '#hriste' : `#uroven=${params.levelId}`) : name === 'map' ? '#mapa' : '#uvod';
    if (location.hash !== hash) { location.hash = hash; return; } // the hashchange event opens the screen
    this.show(name, params);
  },

  show(name, params) {
    this.screen?.unmount();
    closeOverlays();
    document.getElementById('overlays').replaceChildren();
    const Screen = { title: TitleScreen, map: MapScreen, game: GameScreen }[name];
    this.screen = new Screen(this);
    this.screen.mount(ui, params);
  },

  setSound(on) {
    this.progress.data.settings.sound = on;
    this.progress.save();
    sfx.setEnabled(on);
    if (on) { sfx.unlock(); sfx.play('click'); }
  },
  toggleSound() { this.setSound(!this.progress.data.settings.sound); },

  /** The graphics quality (1..10) for the saved setting. "auto" asks the device. */
  graphicsQuality() {
    const s = this.progress.data.settings;
    const chosen = toQuality(s.graphics);
    if (chosen) return chosen;
    const best = autoQuality(deviceInfo(this.view.renderer));
    const limit = toQuality(s.graphicsLimit);
    return limit ? Math.min(best, limit) : best;
  },

  /** @param {'auto'|number} value  'auto' or a quality 1..10 */
  setGraphics(value) {
    const s = this.progress.data.settings;
    s.graphics = toQuality(value) ?? 'auto';
    delete s.graphicsLimit;
    this.progress.save();
    this.view.setQuality(this.graphicsQuality());
  },

  // With "auto", a game that runs too slowly gets a lower quality. The limit is saved.
  onSlowGraphics() {
    const s = this.progress.data.settings;
    if (toQuality(s.graphics)) return;
    const watch = this.view.frameWatch;
    const lower = slowerLevel(this.view.quality, watch.average, watch.slowMs);
    if (!lower) return;
    s.graphicsLimit = lower;
    this.progress.save();
    this.view.setQuality(lower);
  },
};

// Reads the address and opens the matching screen.
function route() {
  const hash = decodeURIComponent(location.hash.slice(1));
  const p = app.progress;
  if (hash === 'mapa') return app.show('map', {});
  if (hash === 'hriste') return app.show('game', { levelId: 'hriste' });
  if (hash.startsWith('uroven=')) {
    const level = getLevel(hash.slice(7));
    if (level && !level.sandbox && p.isUnlocked(level)) return app.show('game', { levelId: level.id });
    return app.go('map');
  }
  return app.show('title', {});
}

function start() {
  if (new URLSearchParams(location.search).has('odemknout')) {
    app.progress.data.unlockAll = true;
    app.progress.data.started = true;
    app.progress.save();
  }
  try {
    const saved = app.progress.data.settings.graphics;
    app.view = new GameView(document.getElementById('stage'), { quality: toQuality(saved) ?? CLASSIC_QUALITY });
  } catch (error) {
    boot.innerHTML = '<div class="boot-box"><h1>Tady hra nepoběží</h1><p>Tvůj prohlížeč neumí 3D grafiku (WebGL). Zkus jiný prohlížeč nebo jiný počítač.</p></div>';
    console.error(error);
    return;
  }
  app.view.setQuality(app.graphicsQuality());
  app.view.onSlow = () => app.onSlowGraphics();
  sfx.setEnabled(app.progress.data.settings.sound);
  // Sound may start only after the first click or key press.
  const unlock = () => sfx.unlock();
  window.addEventListener('pointerdown', unlock, { capture: true });
  window.addEventListener('keydown', unlock, { capture: true });
  window.addEventListener('hashchange', route);
  route();
  boot.classList.add('is-done');
  setTimeout(() => boot.remove(), 600);
}

// Wait for the fonts, so that the editor measures its lines right.
const fonts = document.fonts?.ready ?? Promise.resolve();
Promise.race([fonts, new Promise((r) => setTimeout(r, 2500))]).then(start);

// For tests and for curious players: the app is reachable from the console.
window.robotiVyprava = app;
