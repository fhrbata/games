// What the player has done so far. Saved in the browser (localStorage).

import { LEVELS, prevLevel } from './levels.js';

const KEY = 'roboti-vyprava-v1';

const fresh = () => ({
  robot: { name: 'Karel', color: '#ff8a3d' },
  settings: { sound: true, speed: 1, graphics: 'auto' }, // graphics: 'auto' or a quality 1..10
  levels: {},      // id -> { done, stars, commands, code }
  seen: {},        // things shown once: lessons, tips, stories
  started: false,  // the player went through the intro
  unlockAll: false,
});

function storage() {
  try {
    const s = window.localStorage;
    s.setItem(KEY + ':test', '1');
    s.removeItem(KEY + ':test');
    return s;
  } catch {
    return null; // private mode or storage turned off: play without saving
  }
}

export class Progress {
  constructor() {
    this.store = storage();
    this.data = fresh();
    try {
      const saved = JSON.parse(this.store?.getItem(KEY) ?? 'null');
      if (saved && typeof saved === 'object') {
        const base = fresh();
        this.data = { ...base, ...saved, robot: { ...base.robot, ...saved.robot }, settings: { ...base.settings, ...saved.settings } };
      }
    } catch { /* broken save: start again */ }
  }

  save() {
    try { this.store?.setItem(KEY, JSON.stringify(this.data)); } catch { /* storage full */ }
  }

  reset() {
    const { robot, settings } = this.data;
    this.data = { ...fresh(), robot, settings };
    this.save();
  }

  level(id) { return this.data.levels[id] ?? {}; }
  isDone(id) { return Boolean(this.level(id).done); }
  stars(id) { return this.level(id).stars ?? 0; }
  totalStars() { return LEVELS.reduce((sum, l) => sum + this.stars(l.id), 0); }
  doneCount() { return LEVELS.filter((l) => this.isDone(l.id)).length; }

  // A level is open when the level before it is finished.
  isUnlocked(level) {
    if (level.sandbox || this.data.unlockAll) return true;
    const prev = prevLevel(level.id);
    return !prev || this.isDone(prev.id);
  }

  // The first level that is open and not finished. The last level when all are finished.
  currentLevel() {
    return LEVELS.find((l) => !this.isDone(l.id) && this.isUnlocked(l)) ?? LEVELS.at(-1);
  }

  /**
   * Stores the result of a finished level. Keeps the best result.
   * @returns {{first: boolean, better: boolean}}
   */
  complete(id, { stars, commands }) {
    const old = this.level(id);
    const first = !old.done;
    const better = first || stars > (old.stars ?? 0);
    this.data.levels[id] = {
      ...old,
      done: true,
      stars: Math.max(stars, old.stars ?? 0),
      commands: old.commands ? Math.min(old.commands, commands) : commands,
    };
    this.save();
    return { first, better };
  }

  code(id) { return this.level(id).code ?? null; }
  setCode(id, code) {
    this.data.levels[id] = { ...this.level(id), code };
    this.save();
  }

  hasSeen(key) { return Boolean(this.data.seen[key]); }
  markSeen(key) {
    if (this.data.seen[key]) return;
    this.data.seen[key] = true;
    this.save();
  }
}
