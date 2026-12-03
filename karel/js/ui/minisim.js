// A small animated example for the handbook: a program next to a tiny map
// seen from above. The robot runs the program again and again.
// It uses the same language and the same world rules as the game.

import { World } from '../game/world.js';
import { Session } from '../game/session.js';
import { parse } from '../lang/parser.js';
import { collectDefs, highlightLine } from '../lang/highlight.js';
import { icons } from './icons.js';

const COLORS = { cervena: '#ff4d5a', modra: '#3d8bff', zelena: '#3ddc6e', zluta: '#ffd23d' };
const TELEPORT = { T: '#c77dff', U: '#ffa53d' };
const STEP = 0.42;   // seconds for one command
const THINK = 0.2;   // seconds for a step that does not move the robot
const REST = 1.6;    // seconds of pause before the program starts again

const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

export class MiniSim {
  /**
   * @param {HTMLElement} parent
   * @param {{code: string, map: string[], caption?: string}} demo
   */
  constructor(parent, demo) {
    this.demo = demo;
    this.program = parse(demo.code).program;
    const lines = demo.code.split('\n');
    const defs = collectDefs(demo.code);
    this.root = document.createElement('div');
    this.root.className = 'demo';
    this.root.innerHTML = `
      <div class="demo-code">${lines.map((l, i) => `<div class="demo-line"><span class="demo-ln">${i + 1}</span><span class="demo-text">${highlightLine(l, defs) || ' '}</span></div>`).join('')}</div>
      <div class="demo-view"><canvas></canvas><button class="demo-replay" title="Pustit znovu" aria-label="Pustit znovu">${icons.reset}</button></div>
      ${demo.caption ? `<div class="demo-caption">${demo.caption}</div>` : ''}`;
    parent.append(this.root);
    this.lineEls = [...this.root.querySelectorAll('.demo-line')];
    this.canvas = this.root.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.root.querySelector('.demo-replay').addEventListener('click', () => this.restart());

    const probe = new World(demo.map);
    this.cell = Math.max(26, Math.min(44, Math.floor(250 / probe.w), Math.floor(200 / probe.h)));
    this.pad = 10;
    const w = probe.w * this.cell + this.pad * 2, h = probe.h * this.cell + this.pad * 2;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = w * ratio;
    this.canvas.height = h * ratio;
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.ctx.scale(ratio, ratio);

    this.tick = this.tick.bind(this);
    this.running = false;
    this.visible = false;
    this.observer = new IntersectionObserver((entries) => {
      this.visible = entries.some((e) => e.isIntersecting);
      if (this.visible) this.resume(); else this.pause();
    });
    this.observer.observe(this.root);
    this.restart();
    this.draw();
  }

  restart() {
    this.world = new World(this.demo.map);
    this.session = new Session(this.program, this.world);
    const r = this.world.robot;
    this.pose = { x: r.x, y: r.y, rot: r.dir * Math.PI / 2, scale: 1 };
    this.from = { ...this.pose };
    this.to = { ...this.pose };
    this.kind = 'idle';
    this.clock = 0;
    this.start = 0;
    this.until = 0.6;
    this.dur = 0;
    this.result = null;
    this.ended = null;
    this.bridge = 0;
    this.setLine(null);
  }

  resume() {
    if (this.running || !this.visible) return;
    this.running = true;
    this.last = 0;
    this.raf = requestAnimationFrame(this.tick);
  }

  pause() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  destroy() {
    this.pause();
    this.observer.disconnect();
    this.root.remove();
  }

  setLine(line) {
    for (const [i, el] of this.lineEls.entries()) el.classList.toggle('is-on', i + 1 === line);
  }

  tick(ms) {
    if (!this.running) return;
    const dt = this.last ? Math.min(0.05, (ms - this.last) / 1000) : 0;
    this.last = ms;
    this.clock += dt;
    if (this.clock >= this.until) this.advance();
    this.draw();
    this.raf = requestAnimationFrame(this.tick);
  }

  // Takes the next step of the program and prepares its animation.
  advance() {
    if (this.ended) { this.restart(); return; }
    this.pose = { ...this.to, scale: 1 };
    this.from = { ...this.pose };
    const frame = this.session.next();
    const result = frame.result;
    if (frame.event) this.setLine(frame.event.node.line);
    this.result = result;
    this.kind = result?.kind ?? 'idle';
    this.dur = result ? STEP : frame.event ? THINK : 0;
    const to = { ...this.pose };
    if (result) {
      if (result.kind === 'turn') to.rot = this.pose.rot + result.delta * Math.PI / 2;
      else if (result.kind === 'dance') to.rot = this.pose.rot + Math.PI * 2;
      else if (result.kind === 'move' || result.kind === 'jump') {
        // With a teleport the robot ends elsewhere. Show the walk to the teleport first.
        Object.assign(to, { x: result.to.x, y: result.to.y });
        this.after = result.effects.find((e) => e.kind === 'teleport')?.to ?? null;
      } else if (result.kind === 'fall' || result.kind === 'jumpfall') Object.assign(to, { x: result.to.x, y: result.to.y });
    }
    this.to = to;
    this.start = this.clock;
    this.until = this.clock + this.dur;
    if (frame.done) {
      this.ended = frame.done.status;
      this.until += REST;
      if (this.ended !== 'won' && !result) this.setLine(null);
    }
  }

  draw() {
    const c = this.ctx, s = this.cell, pad = this.pad, world = this.world;
    const k = this.dur > 0 ? Math.min(1, (this.clock - this.start) / this.dur) : 1;
    const e = smooth(k);
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (world.open) this.bridge = Math.min(1, this.bridge + 0.08);

    for (const cell of world.cells) {
      if (!cell) continue;
      const x = pad + cell.x * s, y = pad + cell.y * s;
      const tile = () => { c.beginPath(); c.roundRect(x + 1.5, y + 1.5, s - 3, s - 3, 6); };
      if (cell.bridge && !world.open) {
        c.setLineDash([4, 4]); c.strokeStyle = '#9aa6c9'; c.lineWidth = 1.5; tile(); c.stroke(); c.setLineDash([]);
        continue;
      }
      c.fillStyle = cell.bridge ? '#e2bd86' : cell.color ? COLORS[cell.color] : (cell.x + cell.y) % 2 ? '#cfe9b4' : '#dcf0c6';
      tile(); c.fill();
      c.strokeStyle = 'rgba(40, 70, 30, 0.18)'; c.lineWidth = 1; c.stroke();
      const cx = x + s / 2, cy = y + s / 2;
      if (cell.wall) {
        c.fillStyle = '#69739a'; c.beginPath(); c.roundRect(x + 4, y + 4, s - 8, s - 8, 5); c.fill();
        c.fillStyle = '#8590b5'; c.beginPath(); c.roundRect(x + 4, y + 4, s - 8, (s - 8) * 0.38, 5); c.fill();
      }
      if (cell.gate && !world.open) {
        c.fillStyle = 'rgba(255, 77, 90, 0.35)'; c.strokeStyle = '#ff4d5a'; c.lineWidth = 2;
        c.beginPath(); c.roundRect(x + 5, y + 5, s - 10, s - 10, 4); c.fill(); c.stroke();
      }
      if (cell.button) {
        c.fillStyle = '#3a4160'; c.beginPath(); c.roundRect(x + s * 0.24, y + s * 0.24, s * 0.52, s * 0.52, 4); c.fill();
        c.fillStyle = world.open ? '#3ddc6e' : '#ff4d5a'; c.beginPath(); c.arc(cx, cy, s * 0.15, 0, 7); c.fill();
      }
      if (cell.tele) {
        c.strokeStyle = TELEPORT[cell.tele]; c.lineWidth = 3;
        c.beginPath(); c.arc(cx, cy, s * 0.3, 0, 7); c.stroke();
        c.beginPath(); c.arc(cx, cy, s * 0.13, this.clock * 3, this.clock * 3 + 4.4); c.stroke();
      }
      if (cell.goal) {
        c.fillStyle = 'rgba(46, 198, 107, 0.25)'; c.beginPath(); c.arc(cx, cy, s * 0.36, 0, 7); c.fill();
        c.strokeStyle = '#1fae5c'; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, s * 0.3, 0, 7); c.stroke();
        c.fillStyle = '#1fae5c'; c.beginPath(); c.arc(cx, cy, s * 0.1, 0, 7); c.fill();
      }
      if (cell.crystals > 0) this.drawCrystal(cx, cy, s, cell.crystals);
    }

    // The robot.
    let { x, y, rot, scale } = this.pose;
    const f = this.from, t = this.to;
    x = lerp(f.x, t.x, e); y = lerp(f.y, t.y, e); rot = lerp(f.rot, t.rot, e);
    const kind = this.kind;
    if (kind === 'jump' || kind === 'jumpfall') scale = 1 + Math.sin(k * Math.PI) * 0.35;
    if (kind === 'fall' || kind === 'jumpfall') scale *= k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
    if (kind === 'bump' || kind === 'jumpbump') {
      const d = [[0, -1], [1, 0], [0, 1], [-1, 0]][((Math.round(f.rot / (Math.PI / 2)) % 4) + 4) % 4];
      const push = Math.sin(k * Math.PI) * 0.22;
      x = f.x + d[0] * push; y = f.y + d[1] * push;
    }
    if (kind === 'pick') scale = 1 + Math.sin(k * Math.PI) * 0.12;
    if ((kind === 'move' || kind === 'jump') && this.after) {
      // Teleport: shrink on the way in, appear at the other end.
      if (k > 0.75) { scale *= (k - 0.75) / 0.25; x = this.after.x; y = this.after.y; }
      else if (k > 0.5) scale *= 1 - (k - 0.5) / 0.25;
      if (k >= 1) { this.to = { ...this.to, x: this.after.x, y: this.after.y }; this.after = null; }
    }
    const gone = this.ended && this.ended !== 'won' && (kind === 'fall' || kind === 'jumpfall') && k >= 1;
    if (!gone) this.drawRobot(pad + (x + 0.5) * s, pad + (y + 0.5) * s, rot, scale * s);

    if (this.ended && k >= 1) {
      const ok = this.ended === 'won' || !this.world.goal;
      if (this.world.goal || !ok) {
        c.fillStyle = ok ? '#2ec66b' : '#ff4d6d';
        c.beginPath(); c.arc(this.canvas.clientWidth - 16, 16, 11, 0, 7); c.fill();
        c.strokeStyle = '#fff'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath();
        const bx = this.canvas.clientWidth - 16;
        if (ok) { c.moveTo(bx - 5, 16); c.lineTo(bx - 1, 20); c.lineTo(bx + 5, 12); }
        else { c.moveTo(bx - 4, 12); c.lineTo(bx + 4, 20); c.moveTo(bx + 4, 12); c.lineTo(bx - 4, 20); }
        c.stroke();
      }
    }
  }

  drawCrystal(cx, cy, s, count) {
    const c = this.ctx, r = s * 0.2;
    c.fillStyle = '#19b9e6';
    c.beginPath(); c.moveTo(cx, cy - r * 1.3); c.lineTo(cx + r, cy); c.lineTo(cx, cy + r * 1.3); c.lineTo(cx - r, cy); c.closePath(); c.fill();
    c.fillStyle = '#8cecff';
    c.beginPath(); c.moveTo(cx, cy - r * 1.3); c.lineTo(cx + r, cy); c.lineTo(cx, cy); c.closePath(); c.fill();
    if (count > 1) {
      c.fillStyle = '#1b2240'; c.beginPath(); c.arc(cx + s * 0.28, cy - s * 0.28, s * 0.17, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.font = `700 ${Math.round(s * 0.26)}px 'Baloo 2', sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(String(count), cx + s * 0.28, cy - s * 0.265);
    }
  }

  // The robot seen from above. rot = 0 looks up (north).
  drawRobot(cx, cy, rot, size) {
    const c = this.ctx, r = size * 0.33;
    if (size <= 0.5) return;
    c.save();
    c.translate(cx, cy);
    c.rotate(rot);
    c.fillStyle = 'rgba(27, 34, 64, 0.18)'; c.beginPath(); c.ellipse(0, r * 0.25, r * 1.05, r * 1.05, 0, 0, 7); c.fill();
    c.fillStyle = '#272c3a';
    c.beginPath(); c.roundRect(-r * 1.15, -r * 0.5, r * 0.32, r, 3); c.fill();
    c.beginPath(); c.roundRect(r * 0.83, -r * 0.5, r * 0.32, r, 3); c.fill();
    c.fillStyle = '#f6f8fc'; c.strokeStyle = '#1b2240'; c.lineWidth = 1.6;
    c.beginPath(); c.roundRect(-r * 0.86, -r * 0.86, r * 1.72, r * 1.72, r * 0.45); c.fill(); c.stroke();
    c.fillStyle = '#0e1320'; c.beginPath(); c.roundRect(-r * 0.62, -r * 0.86, r * 1.24, r * 0.6, r * 0.2); c.fill();
    c.fillStyle = '#63f1ff';
    c.beginPath(); c.arc(-r * 0.27, -r * 0.56, r * 0.13, 0, 7); c.fill();
    c.beginPath(); c.arc(r * 0.27, -r * 0.56, r * 0.13, 0, 7); c.fill();
    c.fillStyle = '#ff8a3d'; c.beginPath(); c.arc(0, r * 0.2, r * 0.2, 0, 7); c.fill();
    c.restore();
  }
}
