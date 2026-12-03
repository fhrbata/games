// The game world: a grid of cells, the robot, and the rules of every command.
// This file has no drawing code. The 3D view and the tests both use it.
//
// Map format: an array of strings, one character per cell.
//
//   ' '        nothing (water, lava, space). The robot falls there.
//   '.'        floor
//   '#'        wall
//   '*'        floor with one crystal
//   '2'..'9'   floor with a pile of that many crystals
//   '^ > v <'  floor where the robot starts, facing north / east / south / west
//   'G'        goal
//   'B'        button. Stepping on it opens all gates and bridges.
//   'D'        gate. Closed until the button is pressed.
//   '='        bridge. Missing until the button is pressed.
//   'T' 'U'    teleports. The two cells with the same letter are connected.
//   'r b g y'  red / blue / green / yellow floor

// 0 = north (up on the map), 1 = east, 2 = south, 3 = west.
export const DIRS = [{ dx: 0, dy: -1 }, { dx: 1, dy: 0 }, { dx: 0, dy: 1 }, { dx: -1, dy: 0 }];

const START_DIR = { '^': 0, '>': 1, v: 2, '<': 3 };
const COLOR_OF = { r: 'cervena', b: 'modra', g: 'zelena', y: 'zluta' };

export class World {
  /**
   * @param {string[]} rows  the map
   * @param {{needAll?: boolean}} options  needAll = the goal opens only after all crystals are collected
   */
  constructor(rows, options = {}) {
    this.rows = rows;
    this.options = options;
    this.needAll = Boolean(options.needAll);
    this.h = rows.length;
    this.w = Math.max(...rows.map((r) => r.length));
    this.cells = new Array(this.w * this.h).fill(null);
    this.robot = null;
    this.goal = null;
    this.total = 0;       // crystals in the map at the start
    this.collected = 0;   // crystals the robot picked up
    this.open = false;    // true after the button was pressed
    this.status = 'play'; // 'play' | 'won' | 'dead'
    const teleports = {};

    rows.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        if (ch === ' ') return;
        const c = { x, y, wall: false, crystals: 0, color: null, button: false, gate: false, bridge: false, tele: null, goal: false };
        if (ch === '.') { /* plain floor */ }
        else if (ch === '#') c.wall = true;
        else if (ch === '*') c.crystals = 1;
        else if (ch >= '2' && ch <= '9') c.crystals = Number(ch);
        else if (ch in START_DIR) {
          if (this.robot) throw new Error('map has more than one robot');
          this.robot = { x, y, dir: START_DIR[ch] };
        } else if (ch === 'G') {
          if (this.goal) throw new Error('map has more than one goal');
          c.goal = true;
          this.goal = { x, y };
        } else if (ch === 'B') c.button = true;
        else if (ch === 'D') c.gate = true;
        else if (ch === '=') c.bridge = true;
        else if (ch === 'T' || ch === 'U') { c.tele = ch; (teleports[ch] ??= []).push(c); }
        else if (ch in COLOR_OF) c.color = COLOR_OF[ch];
        else throw new Error(`map has an unknown character "${ch}" at ${x},${y}`);
        this.total += c.crystals;
        this.cells[y * this.w + x] = c;
      });
    });

    if (!this.robot) throw new Error('map has no robot');
    for (const [letter, list] of Object.entries(teleports)) {
      if (list.length !== 2) throw new Error(`teleport "${letter}" must be on exactly two cells`);
    }
    this.teleports = teleports;
    this.start = { ...this.robot };
  }

  cell(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    return this.cells[y * this.w + x];
  }

  // Is there something to stand on?
  isFloor(x, y) {
    const c = this.cell(x, y);
    return Boolean(c) && (!c.bridge || this.open);
  }

  // Is there a wall or a closed gate?
  isBlocked(x, y) {
    const c = this.cell(x, y);
    return Boolean(c) && (c.wall || (c.gate && !this.open));
  }

  // The cell n steps in front of the robot.
  ahead(n = 1) {
    const d = DIRS[this.robot.dir];
    return { x: this.robot.x + d.dx * n, y: this.robot.y + d.dy * n };
  }

  goalOpen() { return !this.needAll || this.collected >= this.total; }

  // What the robot can check. The names are the normalized sensor words of the language.
  sense(name) {
    const here = this.cell(this.robot.x, this.robot.y);
    const a = this.ahead();
    switch (name) {
      case 'zed': return this.isBlocked(a.x, a.y);
      case 'dira': return !this.isFloor(a.x, a.y);
      case 'volno': return this.isFloor(a.x, a.y) && !this.isBlocked(a.x, a.y);
      case 'krystal': return here.crystals > 0;
      case 'cil': return here.goal;
      case 'cervena': case 'modra': case 'zelena': case 'zluta': return here.color === name;
      default: throw new Error('unknown sensor: ' + name);
    }
  }

  // Everything that can change what the robot senses or does. The interpreter
  // uses it to find endless loops.
  stateKey() {
    return `${this.robot.x},${this.robot.y},${this.robot.dir},${this.collected},${this.open ? 1 : 0}`;
  }

  /**
   * Does one built-in command and returns what happened, so the view can animate it.
   * A result with fatal = true ends the run.
   */
  act(name) {
    if (this.status !== 'play') throw new Error('the run is over');
    const r = this.robot;
    switch (name) {
      case 'vlevo': r.dir = (r.dir + 3) % 4; return { kind: 'turn', delta: -1, dir: r.dir };
      case 'vpravo': r.dir = (r.dir + 1) % 4; return { kind: 'turn', delta: 1, dir: r.dir };
      case 'krok': return this.step();
      case 'skoc': return this.jump();
      case 'seber': return this.pick();
      case 'tancuj': return { kind: 'dance' }; // the secret command, changes nothing
      default: throw new Error('unknown command: ' + name);
    }
  }

  step() {
    const from = { x: this.robot.x, y: this.robot.y };
    const to = this.ahead();
    if (this.isBlocked(to.x, to.y)) return this.die({ kind: 'bump', code: 'bump', from, at: to, what: this.cell(to.x, to.y).wall ? 'wall' : 'gate' });
    if (!this.isFloor(to.x, to.y)) return this.die({ kind: 'fall', code: 'fall', from, to });
    this.robot.x = to.x;
    this.robot.y = to.y;
    return { kind: 'move', from, to, effects: this.arrive() };
  }

  jump() {
    const from = { x: this.robot.x, y: this.robot.y };
    const mid = this.ahead(1);
    const to = this.ahead(2);
    for (const [at, isMid] of [[mid, true], [to, false]]) {
      if (this.isBlocked(at.x, at.y)) {
        return this.die({ kind: 'jumpbump', code: 'bump', from, at, mid: isMid, what: this.cell(at.x, at.y).wall ? 'wall' : 'gate' });
      }
    }
    if (!this.isFloor(to.x, to.y)) return this.die({ kind: 'jumpfall', code: 'fall', from, to });
    this.robot.x = to.x;
    this.robot.y = to.y;
    return { kind: 'jump', from, to, effects: this.arrive() };
  }

  pick() {
    const c = this.cell(this.robot.x, this.robot.y);
    if (c.crystals < 1) return this.die({ kind: 'nopick', code: 'nopick', at: { x: c.x, y: c.y } });
    c.crystals--;
    this.collected++;
    return { kind: 'pick', at: { x: c.x, y: c.y }, left: c.crystals, all: this.collected >= this.total };
  }

  die(result) {
    this.status = 'dead';
    return { ...result, fatal: true };
  }

  // The robot just arrived on a cell. Buttons, teleports and the goal react.
  arrive() {
    const effects = [];
    let c = this.cell(this.robot.x, this.robot.y);
    if (c.button && !this.open) {
      this.open = true;
      const targets = this.cells.filter((k) => k && (k.gate || k.bridge)).map((k) => ({ x: k.x, y: k.y, type: k.gate ? 'gate' : 'bridge' }));
      effects.push({ kind: 'button', at: { x: c.x, y: c.y }, targets });
    }
    if (c.tele) {
      const other = this.teleports[c.tele].find((k) => k !== c);
      effects.push({ kind: 'teleport', from: { x: c.x, y: c.y }, to: { x: other.x, y: other.y } });
      this.robot.x = other.x;
      this.robot.y = other.y;
      c = other;
    }
    if (c.goal) {
      if (this.goalOpen()) {
        this.status = 'won';
        effects.push({ kind: 'goal', at: { x: c.x, y: c.y } });
      } else {
        effects.push({ kind: 'locked', at: { x: c.x, y: c.y }, missing: this.total - this.collected });
      }
    }
    return effects;
  }
}
