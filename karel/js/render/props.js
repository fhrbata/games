// Builders of the things in a level: floor tiles, walls, crystals, the goal,
// buttons, gates, bridges, teleports and colored floor.
//
// Every builder returns an object with at least { object } (a THREE.Object3D).
// Some also have update(time) for their idle animation and methods to change
// their state.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ITEM_COLORS } from './themes.js';
import { TAU, canvasTexture, glowSprite, hashString, makeRng } from './util.js';
import { bevel, detail, seg } from './quality.js';
import { gem } from './smooth.js';

// Big see-through glows (beams, force fields) do not get brighter for the bloom:
// over a light floor they would turn into a white blot.
const noGlow = (material) => { material.userData.noGlow = true; return material; };

const smooth = (lo, hi, v) => { const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo))); return t * t * (3 - 2 * t); };

// A rounded box with its top at y = 0. The top is painted with one color, the
// sides fade from the side color to the bottom color.
function tintedBox(w, h, d, radius, topHex, sideHex, bottomHex) {
  const g = new RoundedBoxGeometry(w, h, d, bevel(3), radius);
  g.translate(0, -h / 2, 0);
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const top = new THREE.Color(topHex), side = new THREE.Color(sideHex), bottom = new THREE.Color(bottomHex), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const depth = Math.min(1, Math.max(0, -pos.getY(i) / h));
    c.copy(side).lerp(bottom, smooth(0.2, 1, depth));
    c.lerp(top, smooth(0.3, 0.85, nor.getY(i)));
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

// ───────────────────────────── textures ─────────────────────────────

const textureCache = new Map();
function cached(name, make) {
  const key = `${name}@${detail.texture}`;
  if (!textureCache.has(key)) textureCache.set(key, make());
  return textureCache.get(key);
}

function shade(hex, amount) {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, amount);
  return '#' + c.getHexString();
}

function brickTexture(base, dark) {
  return cached(`brick${base}${dark}`, () => canvasTexture(128, 128, (c) => {
    const rng = makeRng(7);
    c.fillStyle = dark;
    c.fillRect(0, 0, 128, 128);
    for (let row = 0; row < 4; row++) {
      const offset = row % 2 ? 32 : 0;
      for (let col = -1; col < 3; col++) {
        c.fillStyle = shade(base, rng.range(-0.05, 0.05));
        c.beginPath();
        c.roundRect(col * 64 + offset + 2, row * 32 + 2, 60, 28, 5);
        c.fill();
      }
    }
  }));
}

function bandTexture(base, dark) {
  return cached(`band${base}${dark}`, () => canvasTexture(128, 128, (c) => {
    const rng = makeRng(11);
    c.fillStyle = base;
    c.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 16) {
      c.fillStyle = shade(base, rng.range(-0.06, 0.04));
      c.fillRect(0, y, 128, 14);
    }
    c.strokeStyle = dark;
    c.lineWidth = 3;
    for (const y of [42, 86]) { c.beginPath(); c.moveTo(0, y); c.lineTo(128, y); c.stroke(); }
    c.lineWidth = 2;
    for (const [x, y] of [[20, 14], [84, 14], [50, 58], [106, 58], [30, 102], [92, 102]]) c.strokeRect(x, y, 14, 14);
  }));
}

function iceTexture(base) {
  return cached(`ice${base}`, () => canvasTexture(128, 128, (c) => {
    const rng = makeRng(5);
    const g = c.createLinearGradient(0, 0, 128, 128);
    g.addColorStop(0, shade(base, 0.1));
    g.addColorStop(1, shade(base, -0.06));
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    c.strokeStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 9; i++) {
      c.lineWidth = rng.range(1, 3.5);
      const x = rng.range(-30, 120), y = rng.range(0, 128), len = rng.range(20, 70);
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + len, y - len * 0.8); c.stroke();
    }
  }));
}

// Black with bright jagged lines. Used as an emissive map for glowing cracks.
function crackTexture() {
  return cached('crack', () => canvasTexture(128, 128, (c) => {
    const rng = makeRng(3);
    c.fillStyle = '#000';
    c.fillRect(0, 0, 128, 128);
    c.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      let x = rng.range(10, 118), y = 0;
      c.beginPath();
      c.moveTo(x, y);
      while (y < 128) { x += rng.range(-18, 18); y += rng.range(10, 26); c.lineTo(x, y); }
      c.strokeStyle = '#fff';
      c.lineWidth = rng.range(2, 4.5);
      c.stroke();
    }
  }));
}

function panelTexture(base, dark) {
  return cached(`panel${base}${dark}`, () => canvasTexture(128, 128, (c) => {
    c.fillStyle = base;
    c.fillRect(0, 0, 128, 128);
    c.strokeStyle = dark;
    c.lineWidth = 4;
    c.strokeRect(6, 6, 116, 116);
    c.lineWidth = 2;
    c.beginPath(); c.moveTo(6, 64); c.lineTo(122, 64); c.moveTo(64, 6); c.lineTo(64, 64); c.stroke();
    c.fillStyle = dark;
    for (const [x, y] of [[16, 16], [112, 16], [16, 112], [112, 112], [16, 54], [112, 54]]) { c.beginPath(); c.arc(x, y, 3.5, 0, TAU); c.fill(); }
  }));
}

function plankTexture(top, side) {
  return cached(`plank${top}${side}`, () => canvasTexture(128, 128, (c) => {
    const rng = makeRng(9);
    for (let i = 0; i < 4; i++) {
      c.fillStyle = shade(top, rng.range(-0.05, 0.05));
      c.fillRect(i * 32, 0, 32, 128);
    }
    c.strokeStyle = side;
    c.lineWidth = 3;
    for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32, 128); c.stroke(); }
  }));
}

function spiralTexture() {
  return cached('spiral', () => canvasTexture(256, 256, (c) => {
    c.clearRect(0, 0, 256, 256);
    c.translate(128, 128);
    c.lineCap = 'round';
    for (let arm = 0; arm < 3; arm++) {
      c.beginPath();
      for (let i = 0; i <= 60; i++) {
        const a = arm * (TAU / 3) + i * 0.085, r = 8 + i * 1.85;
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        if (i) c.lineTo(x, y); else c.moveTo(x, y);
      }
      c.strokeStyle = 'rgba(255,255,255,0.95)';
      c.lineWidth = 9;
      c.stroke();
    }
  }));
}

function beamTexture() {
  return cached('beam', () => canvasTexture(8, 128, (c) => {
    const g = c.createLinearGradient(0, 128, 0, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.3)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 8, 128);
  }));
}

// A soft-edged rounded square, used for the foam around tiles.
function shoreTexture() {
  return cached('shore', () => canvasTexture(128, 128, (c, w, h, k) => {
    c.clearRect(0, 0, 128, 128);
    c.filter = `blur(${9 * k}px)`;
    c.fillStyle = '#fff';
    c.beginPath();
    c.roundRect(22, 22, 84, 84, 16);
    c.fill();
  }));
}

// ───────────────────────────── floor details ─────────────────────────────
// At high quality the floor tiles get light grey textures: soft spots, grass
// blades, sand ripples, cracks or layers of rock. The textures are multiplied with
// the colors of the tile. The material color makes up for the average color of
// the texture (see liftOf), so the tile keeps its color.

const SURFACE_GREY = '#ececec';

const toLinear = Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });

// The material color that makes the average of a canvas texture white.
function liftOf(texture) {
  if (!texture.userData.lift) {
    const canvas = texture.image;
    const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    const sum = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < data.length; i += 4 * 3) { sum[0] += toLinear[data[i]]; sum[1] += toLinear[data[i + 1]]; sum[2] += toLinear[data[i + 2]]; n++; }
    texture.userData.lift = new THREE.Color(n / sum[0], n / sum[1], n / sum[2]);
  }
  return texture.userData.lift;
}

// Soft round spots, darker or lighter than the grey.
function spots(c, rng, count, size, dark, light) {
  for (let i = 0; i < count; i++) {
    const x = rng.range(0, 128), y = rng.range(0, 128), r = rng.range(size * 0.5, size);
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rng.chance(0.5) ? dark : light);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    // Drawn 9 times, so a spot that crosses an edge goes on at the other side.
    for (const ox of [-128, 0, 128]) for (const oy of [-128, 0, 128]) { c.save(); c.translate(ox, oy); c.fillRect(x - r, y - r, r * 2, r * 2); c.restore(); }
  }
}

function dots(c, rng, count, size, colors) {
  for (let i = 0; i < count; i++) {
    c.fillStyle = rng.pick(colors);
    c.beginPath();
    c.arc(rng.range(0, 128), rng.range(0, 128), rng.range(size * 0.4, size), 0, TAU);
    c.fill();
  }
}

/** The top of a tile. kind: grass, sand, snow or rock. variant: 0..3, so that tiles differ. */
function surfaceTexture(kind, variant) {
  return cached(`surface-${kind}-${variant}`, () => canvasTexture(128, 128, (c) => {
    const rng = makeRng(hashString(kind) + variant * 7919);
    // Snow is almost white: light details would be lost, so it starts from white.
    c.fillStyle = kind === 'snow' ? '#ffffff' : SURFACE_GREY;
    c.fillRect(0, 0, 128, 128);
    c.lineCap = 'round';
    if (kind === 'grass') {
      spots(c, rng, 10, 32, 'rgba(30,60,0,0.05)', 'rgba(255,255,255,0.4)');
      for (let i = 0; i < 260; i++) {
        const x = rng.range(4, 124), y = rng.range(4, 124), a = rng.range(0, TAU), l = rng.range(2.5, 6);
        c.strokeStyle = rng.chance(0.5) ? `rgba(20,60,0,${rng.range(0.08, 0.16)})` : `rgba(255,255,255,${rng.range(0.4, 0.8)})`;
        c.lineWidth = rng.range(1, 1.8);
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 1.5, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
        c.stroke();
      }
    } else if (kind === 'sand') {
      // Soft ripples of wind and fine grains. Light: sand stays clean and bright.
      spots(c, rng, 8, 36, 'rgba(255,255,255,0.45)', 'rgba(200,150,80,0.05)');
      for (let i = 0; i < 9; i++) {
        const y0 = i * 14.2 + rng.range(-3, 3), amp = rng.range(1.5, 3.5), phase = rng.range(0, TAU);
        const wave = (dy) => { c.beginPath(); for (let x = -4; x <= 132; x += 4) c.lineTo(x, y0 + dy + Math.sin(x * 0.07 + phase) * amp); c.stroke(); };
        c.lineWidth = 2.2;
        c.strokeStyle = 'rgba(170,110,40,0.07)';
        wave(0);
        c.strokeStyle = 'rgba(255,255,255,0.5)';
        c.lineWidth = 1.4;
        wave(-2);
      }
      dots(c, rng, 220, 0.8, ['rgba(160,100,30,0.14)', 'rgba(255,255,255,0.7)', 'rgba(255,255,255,0.5)']);
    } else if (kind === 'snow') {
      // Soft drifts: a little blue in the hollows, and fine grains.
      spots(c, rng, 6, 48, 'rgba(160,200,240,0.07)', 'rgba(160,200,240,0.04)');
      dots(c, rng, 140, 0.7, ['rgba(160,200,240,0.14)', 'rgba(180,210,240,0.1)']);
    } else {
      spots(c, rng, 12, 28, 'rgba(0,0,0,0.12)', 'rgba(255,255,255,0.5)');
      dots(c, rng, 500, 1, ['rgba(0,0,0,0.22)', 'rgba(255,255,255,0.6)', 'rgba(40,20,20,0.15)']);
      c.strokeStyle = 'rgba(20,10,10,0.4)';
      for (let i = 0; i < 4; i++) {
        let x = rng.range(10, 118), y = rng.range(10, 118);
        c.lineWidth = rng.range(1, 2);
        c.beginPath();
        c.moveTo(x, y);
        for (let j = 0; j < 5; j++) { x += rng.range(-14, 14); y += rng.range(-14, 14); c.lineTo(x, y); }
        c.stroke();
      }
    }
  }));
}

/** The sides of a tile: layers of earth, sandstone, ice or basalt columns. */
function layersTexture(kind) {
  return cached(`layers-${kind}`, () => canvasTexture(128, 128, (c) => {
    const rng = makeRng(hashString(kind) + 17);
    c.fillStyle = SURFACE_GREY;
    c.fillRect(0, 0, 128, 128);
    if (kind === 'rock') {
      // Basalt columns: dark vertical cracks.
      c.strokeStyle = 'rgba(0,0,0,0.3)';
      for (let x = rng.range(4, 12); x < 128; x += rng.range(12, 22)) {
        c.lineWidth = rng.range(1, 2.2);
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x + rng.range(-3, 3), 128);
        c.stroke();
      }
      dots(c, rng, 200, 1, ['rgba(0,0,0,0.2)', 'rgba(255,255,255,0.4)']);
      return;
    }
    // Layers. The face is wider than high, so the texture is squeezed: the bands are drawn thick.
    let y = 0;
    while (y < 128) {
      const h = rng.range(10, 22);
      c.fillStyle = rng.chance(0.5) ? `rgba(0,0,0,${rng.range(0.03, 0.09)})` : `rgba(255,255,255,${rng.range(0.15, 0.4)})`;
      c.beginPath();
      c.moveTo(0, y);
      for (let x = 0; x <= 128; x += 8) c.lineTo(x, y + Math.sin(x * 0.05 + y) * 1.5);
      for (let x = 128; x >= 0; x -= 8) c.lineTo(x, y + h + Math.sin(x * 0.05 + y + h) * 1.5);
      c.fill();
      y += h;
    }
    if (kind === 'grass' || kind === 'sand') {
      // Pebbles in the earth.
      for (let i = 0; i < 22; i++) {
        c.fillStyle = rng.pick(['rgba(255,255,255,0.45)', 'rgba(0,0,0,0.14)', 'rgba(255,255,255,0.3)']);
        c.beginPath();
        c.ellipse(rng.range(0, 128), rng.range(8, 124), rng.range(1.5, 4), rng.range(2, 5), 0, 0, TAU);
        c.fill();
      }
    } else {
      // Air bubbles in the ice.
      c.strokeStyle = 'rgba(255,255,255,0.7)';
      c.lineWidth = 1;
      for (let i = 0; i < 16; i++) { c.beginPath(); c.arc(rng.range(0, 128), rng.range(0, 128), rng.range(1, 3), 0, TAU); c.stroke(); }
    }
  }));
}

// ───────────────────────────── floor and walls ─────────────────────────────

export function buildTile(theme, x, y) {
  const t = theme.tile;
  const top = t.top[(x + y) % 2];
  const group = new THREE.Group();
  const add = (geometry, material, py = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = py;
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };
  if (t.kind === 'metal') {
    const plate = new THREE.MeshStandardMaterial({ color: top, map: panelTexture('#ffffff', '#9aa6c4'), roughness: 0.45, metalness: 0.35 });
    add(new RoundedBoxGeometry(0.96, 0.1, 0.96, bevel(2), 0.035), plate, -0.05);
    add(new THREE.BoxGeometry(0.86, 0.035, 0.86), new THREE.MeshBasicMaterial({ color: t.glow, toneMapped: false }), -0.115).castShadow = false;
    add(tintedBox(0.7, 0.24, 0.7, 0.05, t.side, t.side, t.bottom), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 }), -0.13);
    return { object: group };
  }
  const rough = t.kind === 'ice' ? 0.3 : 0.9;
  const body = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough });
  const cover = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  if (detail.extras && t.surface) {
    body.map = layersTexture(t.surface);
    cover.map = surfaceTexture(t.surface, hashString(`${x},${y}`) % 4);
    body.color.copy(liftOf(body.map));
    cover.color.copy(liftOf(cover.map));
  }
  add(tintedBox(0.9, 0.5, 0.9, 0.07, t.side, t.side, t.bottom), body, -0.1);
  add(tintedBox(0.98, 0.17, 0.98, 0.06, top, shade(top, -0.08), shade(top, -0.16)), cover);
  return { object: group };
}

// The glow or foam where a tile meets the liquid.
export function buildShore(theme) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshBasicMaterial({ map: shoreTexture(), color: theme.liquid.shore, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = theme.liquid.level + 0.012;
  mesh.material.userData.noGlow = true;
  return { object: mesh };
}

export function buildWall(theme, seed) {
  const w = theme.wall;
  const rng = makeRng(seed);
  const group = new THREE.Group();
  const box = (sx, sy, sz, r, material, py) => {
    const mesh = new THREE.Mesh(new RoundedBoxGeometry(sx, sy, sz, bevel(3), r), material);
    mesh.position.y = py;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const H = 0.7;
  if (w.kind === 'stone') {
    box(0.84, H, 0.84, 0.06, new THREE.MeshStandardMaterial({ map: brickTexture(w.base, w.dark), roughness: 0.95 }), H / 2);
    box(0.9, 0.13, 0.9, 0.055, new THREE.MeshStandardMaterial({ color: w.cap, roughness: 1 }), H + 0.03);
    for (let i = 0; i < 2; i++) {
      const flower = new THREE.Mesh(new THREE.SphereGeometry(0.045, seg(8), seg(6)), new THREE.MeshStandardMaterial({ color: rng.pick(['#ffe14d', '#ff8fb1', '#ffffff']), roughness: 0.8 }));
      flower.position.set(rng.range(-0.3, 0.3), H + 0.12, rng.range(-0.3, 0.3));
      group.add(flower);
    }
  } else if (w.kind === 'sandstone') {
    const mat = new THREE.MeshStandardMaterial({ map: bandTexture(w.base, w.dark), roughness: 0.95 });
    box(0.86, H * 0.72, 0.86, 0.05, mat, H * 0.36);
    box(0.7, H * 0.34, 0.7, 0.05, mat, H * 0.86);
    box(0.92, 0.08, 0.92, 0.035, new THREE.MeshStandardMaterial({ color: w.cap, roughness: 1 }), H * 0.72);
  } else if (w.kind === 'ice') {
    box(0.84, H, 0.84, 0.09, new THREE.MeshStandardMaterial({
      map: iceTexture(w.base), roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.88, emissive: '#7fd0ff', emissiveIntensity: 0.18,
    }), H / 2);
    box(0.9, 0.15, 0.9, 0.07, new THREE.MeshStandardMaterial({ color: w.cap, roughness: 1 }), H + 0.03);
  } else if (w.kind === 'basalt') {
    box(0.84, H, 0.84, 0.07, new THREE.MeshStandardMaterial({
      color: w.base, roughness: 0.75, emissive: w.glow, emissiveMap: crackTexture(), emissiveIntensity: 1.6,
    }), H / 2);
    box(0.9, 0.12, 0.9, 0.05, new THREE.MeshStandardMaterial({ color: w.cap, roughness: 0.9 }), H + 0.03);
  } else {
    box(0.84, H, 0.84, 0.05, new THREE.MeshStandardMaterial({ color: w.base, map: panelTexture('#ffffff', '#8a94b4'), roughness: 0.4, metalness: 0.5 }), H / 2);
    box(0.88, 0.07, 0.88, 0.03, new THREE.MeshStandardMaterial({ color: w.cap, roughness: 0.5, metalness: 0.2 }), H + 0.01);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, seg(12), seg(8)), new THREE.MeshBasicMaterial({ color: w.glow, toneMapped: false }));
    lamp.position.y = H + 0.09;
    group.add(lamp, glowSprite(w.glow, 0.5, 0.7, [0, H + 0.1, 0]));
  }
  return { object: group };
}

// ───────────────────────────── crystals ─────────────────────────────

// Flat faces, or soft edges at the best qualities. Made once, shared by all crystals.
const crystalShapes = {};
function crystalGeometry() {
  const key = detail.smooth ? 'smooth' : 'flat';
  if (!crystalShapes[key]) {
    crystalShapes[key] = detail.smooth ? gem(0.2, 0.58) : new THREE.OctahedronGeometry(0.2, 0).scale(1, 1.45, 1);
    crystalShapes[key].userData.shared = true;
  }
  return crystalShapes[key];
}

function crystalSpots(n) {
  if (n === 1) return [{ x: 0, z: 0, s: 1 }];
  const spots = [];
  const outer = Math.min(n, 5), inner = n - outer;
  for (let i = 0; i < outer; i++) {
    const a = (i / outer) * TAU + 0.4;
    spots.push({ x: Math.cos(a) * 0.22, z: Math.sin(a) * 0.22, s: 0.66 });
  }
  for (let i = 0; i < inner; i++) {
    const a = (i / Math.max(inner, 1)) * TAU;
    const r = inner === 1 ? 0 : 0.09;
    spots.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, s: 0.6, lift: 0.2 });
  }
  return spots;
}

export function buildCrystals(count) {
  const group = new THREE.Group();
  // Little reflection of the sky, so that the faces keep their light and dark sides.
  const material = new THREE.MeshStandardMaterial({
    color: ITEM_COLORS.crystal, emissive: ITEM_COLORS.crystalGlow, emissiveIntensity: 0.9, roughness: 0.18, metalness: 0.05, flatShading: !detail.smooth, envMapIntensity: 0.35,
  });
  // A strong glow would make all faces the same color. The halo glows instead.
  material.userData.glowAmount = 0.25;
  const meshes = crystalSpots(count).map((spot, i) => {
    const mesh = new THREE.Mesh(crystalGeometry(), material);
    mesh.userData.spot = spot;
    mesh.userData.phase = i * 1.3;
    mesh.position.set(spot.x, 0.36 * spot.s + 0.06 + (spot.lift ?? 0), spot.z);
    mesh.scale.setScalar(spot.s);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  });
  const glow = glowSprite(ITEM_COLORS.crystal, 1.0, 0.55);
  glow.material.userData.glowAmount = 0.6;
  glow.position.y = 0.3;
  group.add(glow);
  const api = {
    object: group,
    meshes,
    glow,
    material,
    update(time) {
      for (const m of api.meshes) {
        const s = m.userData.spot;
        m.rotation.y = time * 1.4 + m.userData.phase;
        m.position.y = 0.36 * s.s + 0.06 + (s.lift ?? 0) + Math.sin(time * 2.2 + m.userData.phase) * 0.035;
      }
      glow.material.opacity = api.meshes.length ? 0.45 + Math.sin(time * 2.2) * 0.1 : 0;
    },
    // Removes one crystal from the pile and returns its mesh for the pick-up animation.
    take() { return api.meshes.pop() ?? null; },
  };
  return api;
}

// ───────────────────────────── goal ─────────────────────────────

function buildRocket() {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: '#f5f7fb', roughness: 0.35, metalness: 0.1 });
  const red = new THREE.MeshStandardMaterial({ color: '#ff4d5a', roughness: 0.45 });
  const dark = new THREE.MeshStandardMaterial({ color: '#30364a', roughness: 0.5, metalness: 0.4 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.6, seg(20)), white);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.34, seg(20)), red);
  nose.position.y = 0.47;
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.203, 0.203, 0.07, seg(20)), red);
  stripe.position.y = -0.16;
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.1, seg(16)), dark);
  nozzle.position.y = -0.35;
  const window_ = new THREE.Mesh(new THREE.SphereGeometry(0.085, seg(16), seg(12)), new THREE.MeshStandardMaterial({ color: '#7fdcff', emissive: '#2aa7e0', emissiveIntensity: 0.8, roughness: 0.1 }));
  window_.position.set(0, 0.1, 0.17);
  window_.scale.z = 0.5;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, seg(8), seg(20)), dark);
  rim.position.set(0, 0.1, 0.19);
  g.add(body, nose, stripe, nozzle, window_, rim);
  for (let i = 0; i < 3; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.2), red);
    const a = (i / 3) * TAU + Math.PI / 3;
    fin.position.set(Math.sin(a) * 0.25, -0.22, Math.cos(a) * 0.25);
    fin.rotation.y = a;
    g.add(fin);
  }
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.32, seg(12)), new THREE.MeshBasicMaterial({ color: '#ffb23d', transparent: true, opacity: 0.9, toneMapped: false }));
  flame.rotation.x = Math.PI;
  flame.position.y = -0.55;
  const flameGlow = glowSprite('#ff9d2e', 0.9, 0.8);
  flameGlow.position.y = -0.55;
  g.add(flame, flameGlow);
  g.traverse((o) => { if (o.isMesh && o !== flame) o.castShadow = true; });
  g.userData.flame = flame;
  g.userData.flameGlow = flameGlow;
  return g;
}

function buildStation() {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: '#dfe6f5', roughness: 0.35, metalness: 0.45 });
  const blue = new THREE.MeshStandardMaterial({ color: '#3d8bff', roughness: 0.4, metalness: 0.2 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.07, seg(12), seg(40)), metal);
  ring.rotation.x = Math.PI / 2;
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.2, seg(20), seg(14)), metal);
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.1, seg(14), seg(10)), new THREE.MeshBasicMaterial({ color: '#fff2a8', toneMapped: false }));
  light.position.y = -0.16;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.13, seg(16), seg(10), 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#7fdcff', emissive: '#2aa7e0', emissiveIntensity: 0.7, roughness: 0.1 }));
  dome.position.y = 0.14;
  g.add(ring, core, light, dome, glowSprite('#fff2a8', 0.9, 0.7, [0, -0.2, 0]));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.44, seg(8)), metal);
    spoke.rotation.z = Math.PI / 2;
    spoke.rotation.y = a;
    spoke.position.set(Math.cos(a) * 0.22, 0, -Math.sin(a) * 0.22);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.12), blue);
    panel.position.set(Math.cos(a + TAU / 8) * 0.56, 0, -Math.sin(a + TAU / 8) * 0.56);
    panel.rotation.y = a + TAU / 8;
    g.add(spoke, panel);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

/**
 * The goal: a portal, or a ship that hovers above the pad and beams the robot up.
 * @param {'portal'|'rocket'|'station'} kind
 */
export function buildGoal(kind = 'portal') {
  const group = new THREE.Group();
  const color = new THREE.Color(ITEM_COLORS.goal);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.43, 0.07, seg(32)), new THREE.MeshStandardMaterial({ color: '#2a3152', roughness: 0.5, metalness: 0.4 }));
  pad.position.y = 0.035;
  pad.receiveShadow = true;
  const glowMat = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const padRing = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.035, seg(10), seg(44)), glowMat);
  padRing.rotation.x = Math.PI / 2;
  padRing.position.y = 0.075;
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.27, seg(32)), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, toneMapped: false, depthWrite: false }));
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.078;
  const beamHeight = kind === 'portal' ? 2.3 : 1.25;
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, beamHeight, seg(28), 1, true),
    noGlow(new THREE.MeshBasicMaterial({ map: beamTexture(), color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })),
  );
  beam.position.y = beamHeight / 2 + 0.08;
  const glow = glowSprite(color, 1.5, 0.5);
  glow.position.y = 0.3;
  group.add(pad, padRing, disc, beam, glow);

  const rings = [];
  let ship = null;
  let lock = null;
  if (kind === 'portal') {
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.27 - i * 0.07, 0.022, seg(8), seg(40)), glowMat);
      ring.position.y = 0.62;
      group.add(ring);
      rings.push(ring);
    }
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, detail.smooth ? 3 : 0), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }));
    core.position.y = 0.62;
    group.add(core);
    rings.push(core);
  } else {
    ship = kind === 'rocket' ? buildRocket() : buildStation();
    ship.position.y = kind === 'rocket' ? 1.75 : 1.6;
    group.add(ship);
  }

  // A padlock that floats above the goal while it is closed.
  const lockMat = new THREE.MeshStandardMaterial({ color: '#ffd23d', roughness: 0.35, metalness: 0.5, emissive: '#7a5a00', emissiveIntensity: 0.5 });
  lock = new THREE.Group();
  const lockBody = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.16, 0.09, bevel(2), 0.03), lockMat);
  const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, seg(8), seg(20), Math.PI), lockMat);
  shackle.position.y = 0.08;
  lock.add(lockBody, shackle);
  lock.position.y = kind === 'portal' ? 0.62 : 0.5;
  lock.visible = false;
  group.add(lock);

  let locked = false;
  let power = 1; // 1 = normal, more = boosted for the win animation
  const api = {
    object: group, beam, ship, kind, lock, pad,
    setLocked(value) {
      locked = value;
      const c = new THREE.Color(value ? ITEM_COLORS.goalLocked : ITEM_COLORS.goal);
      glowMat.color.copy(c);
      disc.material.color.copy(c);
      beam.material.color.copy(c);
      glow.material.color.copy(c);
      lock.visible = value;
      beam.visible = !value;
      for (const r of rings) r.visible = !value || r.geometry.type !== 'IcosahedronGeometry';
    },
    isLocked: () => locked,
    setPower(value) { power = value; },
    update(time) {
      const speed = locked ? 0.25 : 1;
      rings.forEach((r, i) => {
        r.rotation.x = time * (1.3 + i * 0.5) * speed + i;
        r.rotation.y = time * (0.9 + i * 0.7) * speed;
        if (locked) r.rotation.x = Math.PI / 2;
      });
      beam.material.opacity = (0.42 + Math.sin(time * 3) * 0.1) * power;
      beam.rotation.y = time * 0.6;
      glow.material.opacity = (locked ? 0.25 : 0.45 + Math.sin(time * 3) * 0.1) * Math.min(power, 2);
      disc.material.opacity = 0.3 + Math.sin(time * 3 + 1) * 0.08;
      lock.rotation.y = time * 1.5;
      lock.position.y = (kind === 'portal' ? 0.62 : 0.5) + Math.sin(time * 2) * 0.04;
      if (ship && !ship.userData.launched) {
        ship.position.y = (kind === 'rocket' ? 1.75 : 1.6) + Math.sin(time * 1.6) * 0.05;
        if (kind === 'station') ship.rotation.y = time * 0.5;
        const flame = ship.userData.flame;
        if (flame) {
          flame.scale.y = 0.55 + Math.sin(time * 31) * 0.12 + Math.sin(time * 17) * 0.08;
          ship.userData.flameGlow.material.opacity = 0.55 + Math.sin(time * 23) * 0.15;
        }
      }
    },
  };
  return api;
}

// ───────────────────────────── button, gate, bridge ─────────────────────────────

export function buildButton() {
  const group = new THREE.Group();
  const base = new THREE.Mesh(new RoundedBoxGeometry(0.58, 0.08, 0.58, bevel(2), 0.03), new THREE.MeshStandardMaterial({ color: '#39405c', roughness: 0.5, metalness: 0.4 }));
  base.position.y = 0.04;
  base.receiveShadow = true;
  const capMat = new THREE.MeshStandardMaterial({ color: ITEM_COLORS.button, emissive: ITEM_COLORS.button, emissiveIntensity: 0.55, roughness: 0.35 });
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.1, seg(24)), capMat);
  cap.position.y = 0.13;
  cap.castShadow = true;
  const glow = glowSprite(ITEM_COLORS.button, 0.9, 0.5);
  glow.position.y = 0.2;
  group.add(base, cap, glow);
  const api = {
    object: group, cap,
    setPressed(pressed) {
      cap.position.y = pressed ? 0.085 : 0.13;
      const c = pressed ? ITEM_COLORS.buttonOn : ITEM_COLORS.button;
      capMat.color.set(c);
      capMat.emissive.set(c);
      glow.material.color.set(c);
    },
    update(time) { glow.material.opacity = 0.4 + Math.sin(time * 4) * 0.15; },
  };
  return api;
}

export function buildGate() {
  const group = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: '#3a4160', roughness: 0.45, metalness: 0.5 });
  const lightMat = new THREE.MeshBasicMaterial({ color: ITEM_COLORS.gate, toneMapped: false });
  const posts = new THREE.Group();
  for (const [px, pz] of [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.92, seg(12)), postMat);
    post.position.set(px, 0.46, pz);
    post.castShadow = true;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.065, seg(12), seg(8)), lightMat);
    lamp.position.set(px, 0.95, pz);
    posts.add(post, lamp);
  }
  const fieldMat = noGlow(new THREE.MeshBasicMaterial({ color: ITEM_COLORS.gate, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  const field = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.86, 0.7), fieldMat);
  field.position.y = 0.45;
  const bars = new THREE.Group();
  for (const by of [0.2, 0.45, 0.7]) {
    for (const [sx, sz, px, pz] of [[0.72, 0.03, 0, -0.36], [0.72, 0.03, 0, 0.36], [0.03, 0.72, -0.36, 0], [0.03, 0.72, 0.36, 0]]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.03, sz), lightMat);
      bar.position.set(px, by, pz);
      bars.add(bar);
    }
  }
  group.add(posts, field, bars);
  let openness = 0;
  const api = {
    object: group,
    // 0 = closed, 1 = open
    setOpen(k) {
      openness = k;
      field.visible = bars.visible = k < 1;
      bars.scale.y = 1 - k;
      field.scale.y = 1 - k;
      field.position.y = 0.45 * (1 - k);
      posts.position.y = -0.62 * k;
      lightMat.color.set(k >= 1 ? ITEM_COLORS.buttonOn : ITEM_COLORS.gate);
    },
    update(time) { fieldMat.opacity = (0.22 + Math.sin(time * 5) * 0.08) * (1 - openness); },
  };
  return api;
}

export function buildBridge(theme) {
  const b = theme.bridge;
  const group = new THREE.Group();
  const slabMat = new THREE.MeshStandardMaterial({ color: '#ffffff', map: plankTexture(b.top, b.side), roughness: 0.85, transparent: true });
  const slab = new THREE.Mesh(new RoundedBoxGeometry(0.98, 0.16, 0.98, bevel(2), 0.04), slabMat);
  slab.position.y = -0.08;
  slab.castShadow = true;
  slab.receiveShadow = true;
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(0.94, 0.14, 0.94)),
    new THREE.LineDashedMaterial({ color: '#ffffff', dashSize: 0.09, gapSize: 0.07, transparent: true, opacity: 0.85, toneMapped: false }),
  );
  edges.computeLineDistances();
  edges.position.y = -0.08;
  group.add(slab, edges);
  const api = {
    object: group,
    // 0 = hidden (only the dashed outline), 1 = in place
    setOpen(k) {
      slab.visible = k > 0;
      slab.position.y = -0.08 - (1 - k) * 0.9;
      slabMat.opacity = Math.min(1, k * 1.5);
      slabMat.transparent = k < 1;
      edges.visible = k < 1;
      edges.material.opacity = 0.85 * (1 - k);
    },
    update(time) { if (edges.visible) edges.material.dashOffset = -time * 0.12; },
  };
  return api;
}

// ───────────────────────────── teleport and colored floor ─────────────────────────────

export function buildTeleport(letter) {
  const color = ITEM_COLORS.teleport[letter] ?? '#c77dff';
  const group = new THREE.Group();
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.44, 0.07, seg(32)), new THREE.MeshStandardMaterial({ color: '#2a2f4c', roughness: 0.5, metalness: 0.4 }));
  pad.position.y = 0.035;
  pad.receiveShadow = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.04, seg(10), seg(44)), new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.08;
  const swirl = new THREE.Mesh(
    new THREE.CircleGeometry(0.3, seg(36)),
    new THREE.MeshBasicMaterial({ map: spiralTexture(), color, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
  );
  swirl.rotation.x = -Math.PI / 2;
  swirl.position.y = 0.085;
  const column = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 0.9, seg(24), 1, true),
    noGlow(new THREE.MeshBasicMaterial({ map: beamTexture(), color, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, toneMapped: false })),
  );
  column.position.y = 0.53;
  const glow = glowSprite(color, 1.2, 0.45);
  glow.position.y = 0.25;
  group.add(pad, ring, swirl, column, glow);
  return {
    object: group, color,
    update(time) {
      swirl.rotation.z = -time * 2.2;
      column.material.opacity = 0.3 + Math.sin(time * 3.5) * 0.1;
    },
  };
}

export function buildColorPad(colorName) {
  const color = ITEM_COLORS.floor[colorName];
  const mesh = new THREE.Mesh(
    new RoundedBoxGeometry(0.78, 0.05, 0.78, bevel(2), 0.022),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.5, roughness: 0.4 }),
  );
  mesh.position.y = 0.02;
  mesh.receiveShadow = true;
  const inner = new THREE.Mesh(
    new THREE.RingGeometry(0.2, 0.26, seg(28)),
    new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7, toneMapped: false, depthWrite: false }),
  );
  inner.material.userData.noGlow = true;
  inner.rotation.x = -Math.PI / 2;
  inner.position.y = 0.048;
  const group = new THREE.Group();
  group.add(mesh, inner);
  return {
    object: group,
    update(time) { mesh.material.emissiveIntensity = 0.45 + Math.sin(time * 2.5) * 0.15; },
  };
}
