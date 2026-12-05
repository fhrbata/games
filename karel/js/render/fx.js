// Particles: sparkles, splashes, confetti, snow and other small effects.
// All particles of one system are drawn as one THREE.Points object.

import * as THREE from 'three';
import { TAU } from './util.js';
import { glowBoost } from './glow.js';

const VERTEX = /* glsl */ `
attribute vec3 aColor;
attribute float aSize;
attribute float aAlpha;
uniform float uScale;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vColor = aColor;
  vAlpha = aAlpha;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uScale / max(0.1, -mv.z);
}`;

const FRAGMENT = /* glsl */ `
uniform float uSoft;
uniform float uBoost;
varying vec3 vColor;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = (1.0 - smoothstep(uSoft, 0.5, d)) * vAlpha;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vColor * uBoost, a);
  #include <colorspace_fragment>
}`;

export class Particles {
  /**
   * @param {number} max  most particles alive at once
   * @param {boolean} additive  true = glowing (light adds up), false = solid dots
   */
  constructor(max, additive) {
    this.max = max;
    this.count = 0;
    this.items = new Array(max);
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.alpha = new Float32Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT,
      uniforms: { uScale: { value: 600 }, uSoft: { value: additive ? 0.0 : 0.32 }, uBoost: additive ? glowBoost : { value: 1 } },
      transparent: true, depthWrite: false, toneMapped: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(g, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    this.tmp = new THREE.Color();
  }

  // Keeps the particle size right for the current canvas height and camera angle.
  setViewport(heightPx, fovDegrees) {
    this.material.uniforms.uScale.value = heightPx / (2 * Math.tan((fovDegrees * Math.PI) / 360));
  }

  /**
   * @param {object} p  x, y, z, vx, vy, vz, color (hex string), size (world units),
   *                    life (seconds), gravity, drag, fadeIn (seconds)
   */
  emit(p) {
    if (this.count >= this.max) return;
    this.tmp.set(p.color);
    this.items[this.count++] = {
      x: p.x, y: p.y, z: p.z, vx: p.vx ?? 0, vy: p.vy ?? 0, vz: p.vz ?? 0,
      r: this.tmp.r, g: this.tmp.g, b: this.tmp.b,
      size: p.size ?? 0.1, life: p.life ?? 1, age: 0, gravity: p.gravity ?? 0, drag: p.drag ?? 0, fadeIn: p.fadeIn ?? 0,
      alpha: p.alpha ?? 1, shrink: p.shrink ?? true, floor: p.floor ?? null,
    };
  }

  update(dt) {
    let i = 0;
    while (i < this.count) {
      const p = this.items[i];
      p.age += dt;
      if (p.age >= p.life) { this.items[i] = this.items[--this.count]; continue; }
      p.vy -= p.gravity * dt;
      if (p.drag) { const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy *= k; p.vz *= k; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.floor !== null && p.y < p.floor) { p.y = p.floor; p.vy = 0; p.vx *= 0.5; p.vz *= 0.5; }
      const k = p.age / p.life;
      const fade = p.fadeIn ? Math.min(1, p.age / p.fadeIn) : 1;
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      this.col[i * 3] = p.r; this.col[i * 3 + 1] = p.g; this.col[i * 3 + 2] = p.b;
      this.size[i] = p.size * (p.shrink ? 1 - k * 0.6 : 1);
      this.alpha[i] = p.alpha * fade * (1 - k * k);
      i++;
    }
    const g = this.points.geometry;
    g.setDrawRange(0, this.count);
    for (const name of ['position', 'aColor', 'aSize', 'aAlpha']) g.attributes[name].needsUpdate = true;
  }

  clear() { this.count = 0; this.points.geometry.setDrawRange(0, 0); }
}

const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// Ready-made effects. `glow` and `solid` are two Particles systems.
export class Effects {
  constructor() {
    this.glow = new Particles(700, true);
    this.solid = new Particles(700, false);
    this.objects = [this.glow.points, this.solid.points];
  }

  update(dt) { this.glow.update(dt); this.solid.update(dt); }
  setViewport(h, fov) { this.glow.setViewport(h, fov); this.solid.setViewport(h, fov); }
  clear() { this.glow.clear(); this.solid.clear(); }

  // Glittering dots flying out from a point (crystal picked up, teleport).
  sparkle(x, y, z, color, count = 16) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU), u = rand(-0.2, 1), s = rand(0.5, 1.7);
      this.glow.emit({ x, y, z, vx: Math.cos(a) * s, vy: u * 1.6 + 0.4, vz: Math.sin(a) * s, color: i % 3 ? color : '#ffffff', size: rand(0.1, 0.22), life: rand(0.45, 0.9), gravity: 1.5, drag: 1.5 });
    }
  }

  // Yellow stars after the robot hits something.
  stars(x, y, z) {
    for (let i = 0; i < 12; i++) {
      const a = rand(0, TAU), s = rand(0.8, 1.9);
      this.glow.emit({ x, y, z, vx: Math.cos(a) * s, vy: rand(0.8, 2.4), vz: Math.sin(a) * s, color: pick(['#ffe14d', '#ffffff', '#ffb347']), size: rand(0.14, 0.26), life: rand(0.5, 0.95), gravity: 4, drag: 0.8 });
    }
  }

  // Drops flying up when the robot falls into water, sand or lava.
  splash(x, y, z, colors, glowing = false) {
    const system = glowing ? this.glow : this.solid;
    for (let i = 0; i < 34; i++) {
      const a = rand(0, TAU), s = rand(0.3, 1.5);
      system.emit({ x: x + Math.cos(a) * 0.15, y, z: z + Math.sin(a) * 0.15, vx: Math.cos(a) * s, vy: rand(1.8, 4.6), vz: Math.sin(a) * s, color: pick(colors), size: rand(0.1, 0.22), life: rand(0.6, 1.1), gravity: 9, shrink: true });
    }
  }

  // Small puffs near the ground (landing, starting to move).
  dust(x, y, z, color, count = 6) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU), s = rand(0.2, 0.7);
      this.solid.emit({ x, y: y + 0.05, z, vx: Math.cos(a) * s, vy: rand(0.1, 0.5), vz: Math.sin(a) * s, color, size: rand(0.12, 0.24), life: rand(0.35, 0.6), drag: 3, alpha: 0.55 });
    }
  }

  // Fire under the robot when it jumps.
  jet(x, y, z) {
    for (let i = 0; i < 3; i++) {
      this.glow.emit({ x: x + rand(-0.12, 0.12), y, z: z + rand(-0.12, 0.12), vx: rand(-0.2, 0.2), vy: rand(-2.2, -1.2), vz: rand(-0.2, 0.2), color: pick(['#ffd24d', '#ff8a2e', '#ffffff']), size: rand(0.14, 0.26), life: rand(0.2, 0.4) });
    }
  }

  // Bright dots that rise in a column (goal, teleport, beam).
  rise(x, y, z, color, count = 2, radius = 0.28) {
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU), r = rand(0, radius);
      this.glow.emit({ x: x + Math.cos(a) * r, y: y + rand(0, 0.3), z: z + Math.sin(a) * r, vy: rand(0.5, 1.3), color: i % 2 ? color : '#ffffff', size: rand(0.06, 0.14), life: rand(0.8, 1.6), fadeIn: 0.2 });
    }
  }

  // Colored paper flying up when a level is finished.
  confetti(x, y, z, count = 90) {
    const colors = ['#ff4d6d', '#ffd23d', '#3ddc6e', '#3d8bff', '#c77dff', '#ff8a3d', '#ffffff'];
    for (let i = 0; i < count; i++) {
      const a = rand(0, TAU), s = rand(0.6, 3.2);
      this.solid.emit({ x, y, z, vx: Math.cos(a) * s, vy: rand(3, 7.5), vz: Math.sin(a) * s, color: pick(colors), size: rand(0.1, 0.2), life: rand(1.4, 2.6), gravity: 6.5, drag: 0.9, shrink: false });
    }
  }

  // Flames and smoke under a starting rocket.
  exhaust(x, y, z) {
    for (let i = 0; i < 5; i++) {
      this.glow.emit({ x: x + rand(-0.08, 0.08), y, z: z + rand(-0.08, 0.08), vx: rand(-0.5, 0.5), vy: rand(-3.5, -1.5), vz: rand(-0.5, 0.5), color: pick(['#ffd24d', '#ff8a2e', '#ffffff', '#ff5a1e']), size: rand(0.18, 0.36), life: rand(0.3, 0.7) });
    }
    this.solid.emit({ x, y: y - 0.3, z, vx: rand(-0.8, 0.8), vy: rand(-1.2, -0.2), vz: rand(-0.8, 0.8), color: '#e8ecf5', size: rand(0.3, 0.55), life: rand(0.8, 1.4), drag: 1.2, alpha: 0.5, shrink: false });
  }

  /**
   * One step of the weather of a world. Call it every frame.
   * @param {object} ambient  { kind, color } from the theme
   * @param {number} dt  seconds since the last frame
   * @param {number} reach  half size of the area to fill
   */
  weather(ambient, dt, reach) {
    const n = (rate) => { const v = rate * dt; return Math.floor(v) + (Math.random() < v % 1 ? 1 : 0); };
    const x = () => rand(-reach, reach), z = () => rand(-reach, reach);
    switch (ambient.kind) {
      case 'snow':
        for (let i = n(26); i > 0; i--) this.solid.emit({ x: x(), y: rand(3.5, 5.5), z: z(), vx: rand(-0.25, 0.1), vy: rand(-1.0, -0.6), vz: rand(-0.1, 0.25), color: ambient.color, size: rand(0.05, 0.11), life: rand(4.5, 6.5), fadeIn: 0.5, alpha: 0.9, shrink: false });
        break;
      case 'embers':
        for (let i = n(14); i > 0; i--) this.glow.emit({ x: x(), y: rand(-0.3, 0.1), z: z(), vx: rand(-0.15, 0.15), vy: rand(0.4, 1.2), vz: rand(-0.15, 0.15), color: pick([ambient.color, '#ff7a1f', '#ffe36b']), size: rand(0.05, 0.12), life: rand(2.2, 4.2), fadeIn: 0.4 });
        break;
      case 'pollen':
        for (let i = n(5); i > 0; i--) this.glow.emit({ x: x(), y: rand(0.2, 2.2), z: z(), vx: rand(-0.12, 0.25), vy: rand(-0.04, 0.12), vz: rand(-0.12, 0.12), color: ambient.color, size: rand(0.04, 0.08), life: rand(3.5, 6), fadeIn: 1, alpha: 0.7, shrink: false });
        break;
      case 'dust':
        for (let i = n(7); i > 0; i--) this.solid.emit({ x: -reach, y: rand(-0.1, 1.2), z: z(), vx: rand(0.8, 1.9), vy: rand(-0.05, 0.1), vz: rand(-0.1, 0.1), color: ambient.color, size: rand(0.05, 0.1), life: rand(6, 10), fadeIn: 1, alpha: 0.5, shrink: false });
        break;
      default: // stars: slow twinkling dots between the platforms
        for (let i = n(4); i > 0; i--) this.glow.emit({ x: x(), y: rand(-2, 2.5), z: z(), vx: rand(-0.05, 0.05), vy: rand(-0.03, 0.03), vz: rand(-0.05, 0.05), color: ambient.color, size: rand(0.04, 0.09), life: rand(2.5, 5), fadeIn: 1, alpha: 0.8, shrink: false });
    }
  }
}
