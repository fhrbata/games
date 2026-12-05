// Scenery around the path. It is only decoration: the robot never touches it.
// Each world has its own set: lily pads, dunes, ice floes, lava rocks, stars.
//
// At high quality there is more of it. The extra things come from their own
// random numbers ("extra"), so the rest of the scenery stays where it is at the
// other qualities.

import * as THREE from 'three';
import { TAU, canvasTexture, glowSprite, makeRng, mergeParts } from './util.js';
import { detail, seg } from './quality.js';
import { detailMesh, flower, pebble, tuft } from './details.js';
import { windy } from './wind.js';
import { blob, disc, firLayer, peak, pyramid, ribbed, rock, seedAt, volcano } from './smooth.js';

// Detail of the low-poly tree tops and planets: rounder at high quality.
const facets = () => (detail.extras ? 1 : 0);

// Flat faces: the low-poly look. At the best qualities the shapes are smooth (smooth.js).
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: !detail.smooth, ...extra });

// A stone at (x, z): flat faces, or smooth at the best qualities.
const stone = (s, x, z, options) => (detail.smooth ? rock(s, seedAt(x, z), options) : new THREE.DodecahedronGeometry(s, 0));

function put(parent, geometry, material, x, y, z, { cast = true, scale = null, rot = null } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  if (scale) mesh.scale.set(...scale);
  if (rot) mesh.rotation.set(...rot);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/**
 * Random free spots around the level.
 * @param {object} layout  { cells: [[x,z],...], halfW, halfH } in 3D units
 * @param {object} o  count, reach = how far from the level, avoid = distance kept
 *                    from the path, spacing = distance between spots,
 *                    back = true keeps the spots out of the front (near the camera)
 */
function scatter(rng, layout, { count, reach = 8, avoid = 1.3, spacing = 1.2, back = false, minOut = 0 }, taken = []) {
  const spots = [];
  for (let tries = 0; tries < count * 40 && spots.length < count; tries++) {
    const x = rng.range(-layout.halfW - reach, layout.halfW + reach);
    const z = rng.range(-layout.halfH - reach, layout.halfH + reach);
    const out = Math.hypot(Math.max(Math.abs(x) - layout.halfW, 0), Math.max(Math.abs(z) - layout.halfH, 0));
    if (out > reach || out < minOut) continue;
    if (back && z > layout.halfH - 0.5 && Math.abs(x) < layout.halfW + 2.5) continue;
    if (layout.cells.some(([cx, cz]) => Math.hypot(cx - x, cz - z) < avoid)) continue;
    if (spots.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < spacing)) continue;
    if (taken.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < spacing)) continue;
    spots.push([x, z]);
  }
  return spots;
}

/**
 * Puts things on free spots: make(rng, x, z) for each spot. At high quality, half as
 * many again on other spots, made with the extra random numbers.
 */
function place(rng, extra, layout, options, make) {
  const spots = scatter(rng, layout, options);
  for (const [x, z] of spots) make(rng, x, z);
  if (!detail.extras) return;
  for (const [x, z] of scatter(extra, layout, { ...options, count: Math.ceil(options.count / 2) }, spots)) make(extra, x, z);
}

// Grass, flowers and pebbles on top of a flattened sphere (an island or a mound).
// top = height of its top, r = its radius, flat = its height / r.
function moundDetails(rng, top, r, flat, colors, count) {
  const parts = [];
  for (let i = count; i > 0; i--) {
    const a = rng.range(0, TAU), d = Math.sqrt(rng()) * r * 0.75;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const y = top - r * flat * (1 - Math.sqrt(Math.max(0, 1 - (d / r) ** 2))) - 0.01;
    const here = [];
    if (rng.chance(0.7)) tuft(here, rng, x, z, colors, 0.11);
    else if (rng.chance(0.6)) flower(here, rng, x, z);
    else pebble(here, rng, x, z, ['#98a2a8', '#b5bdc2'], 0.05);
    for (const part of here) { part.position[1] += y; part.base = y; parts.push(part); }
  }
  return detailMesh(parts);
}

// ───────────────────────────── Zelená louka ─────────────────────────────

function louka(group, updates, rng, layout, theme, extra) {
  const level = theme.liquid.level;
  const padMat = mat('#4fae3c', { flatShading: false, side: THREE.DoubleSide });
  const pads = [];
  place(rng, extra, layout, { count: 16, reach: 6, avoid: 0.95, spacing: 0.9 }, (rng, x, z) => {
    const r = rng.range(0.2, 0.36);
    const pad = put(group, new THREE.CircleGeometry(r, seg(14), 0.25, TAU - 0.6), padMat, x, level + 0.02, z, { cast: false, rot: [-Math.PI / 2, 0, rng.range(0, TAU)] });
    pads.push({ mesh: pad, phase: rng.range(0, TAU) });
    if (rng.chance(0.35)) {
      const flower = new THREE.Group();
      const cup = detail.smooth ? firLayer(0.09, 0.1, seedAt(x, z), { tips: 6, depth: 0.22, segments: 36 }) : new THREE.ConeGeometry(0.09, 0.1, 7);
      put(flower, cup, mat(rng.pick(['#ff9ec4', '#ffffff', '#ffd0e4'])), 0, 0.05, 0, { rot: [Math.PI, 0, 0] });
      put(flower, new THREE.SphereGeometry(0.035, seg(8), seg(6)), mat('#ffd94d'), 0, 0.08, 0);
      flower.position.set(x, level + 0.03, z);
      group.add(flower);
      pads.push({ mesh: flower, phase: pads.at(-1).phase });
    }
  });
  updates.push((time) => { for (const p of pads) p.mesh.position.y = level + 0.025 + Math.sin(time * 1.3 + p.phase) * 0.012; });

  // One mesh for each group of reeds, so that the reeds can move in the wind.
  const reedMat = windy(mat('#ffffff', { vertexColors: true }), 0.1);
  place(rng, extra, layout, { count: 7, reach: 5, avoid: 1.0, spacing: 1.6 }, (rng, x, z) => {
    const parts = [];
    for (let i = 0; i < rng.int(3, 5); i++) {
      const h = rng.range(0.45, 0.9);
      const rx = rng.range(-0.18, 0.18), rz = rng.range(-0.18, 0.18);
      parts.push({ geometry: new THREE.CylinderGeometry(0.014, 0.02, h, detail.smooth ? 8 : 5), color: '#5c9a3a', position: [rx, h / 2, rz], sway: true });
      if (rng.chance(0.6)) parts.push({ geometry: detail.smooth ? new THREE.CapsuleGeometry(0.035, 0.1, 4, 14) : new THREE.CapsuleGeometry(0.035, 0.1, 3, 6), color: '#7a4a25', position: [rx, h, rz], sway: true });
    }
    put(group, mergeParts(parts), reedMat, x, level, z);
  });

  const rockMat = mat('#98a2a8');
  place(rng, extra, layout, { count: 6, reach: 7, avoid: 1.1, spacing: 1.5 }, (rng, x, z) => {
    const s = rng.range(0.18, 0.4);
    put(group, stone(s, x, z), rockMat, x, level + s * 0.2, z, { scale: [1, 0.6, 1], rot: [rng.range(0, 3), rng.range(0, 3), 0] });
  });

  const grass = mat('#7cc94a', { flatShading: false });
  const trunk = mat('#8a5a2e');
  const leaves = [mat('#3f9f3a'), mat('#56b548'), mat('#2f8a3a')];
  const treeTop = (r, x, z, k) => (detail.smooth ? blob(r, seedAt(x, z, k)) : new THREE.IcosahedronGeometry(r, facets()));
  for (const [x, z] of scatter(rng, layout, { count: 7, reach: 10, avoid: 2.4, spacing: 3, back: true, minOut: 1.6 })) {
    const r = rng.range(0.7, 1.4);
    put(group, new THREE.SphereGeometry(r, seg(14), seg(8)), grass, x, level - r * 0.12, z, { scale: [1, 0.32, 1] });
    const trees = rng.int(1, 2);
    for (let i = 0; i < trees; i++) {
      const tx = x + rng.range(-0.35, 0.35) * r, tz = z + rng.range(-0.35, 0.35) * r;
      const h = rng.range(0.5, 0.9);
      const base = level + r * 0.16;
      put(group, new THREE.CylinderGeometry(0.06, 0.09, h, detail.smooth ? 16 : 7), trunk, tx, base + h / 2, tz);
      put(group, treeTop(rng.range(0.34, 0.5), tx, tz, 1), rng.pick(leaves), tx, base + h + 0.2, tz, { rot: [rng.range(0, 3), rng.range(0, 3), 0] });
      put(group, treeTop(rng.range(0.22, 0.32), tx, tz, 2), rng.pick(leaves), tx + 0.2, base + h + 0.02, tz + 0.1, { rot: [rng.range(0, 3), 0, 0] });
    }
    if (detail.extras) {
      const mesh = moundDetails(extra, level - r * 0.12 + r * 0.32, r, 0.32, ['#5aa83a', '#6fbf45', '#4f9a35', '#86cf55'], Math.round(r * 9));
      mesh.position.set(x, 0, z);
      group.add(mesh);
    }
  }
}

// ───────────────────────────── Horká poušť ─────────────────────────────

function poust(group, updates, rng, layout, theme, extra) {
  const level = theme.liquid.level;
  const dune = mat('#f0cc85', { flatShading: false });
  const duneSpots = scatter(rng, layout, { count: 7, reach: 13, avoid: 4.2, spacing: 4, minOut: 3 });
  for (const [x, z] of duneSpots) {
    const r = rng.range(1.4, 3.2);
    put(group, new THREE.SphereGeometry(r, seg(18), seg(10)), dune, x, level - r * 0.08, z, { scale: [1, rng.range(0.3, 0.42), rng.range(0.6, 0.9)], rot: [0, rng.range(0, 3), 0] });
  }

  const cactus = mat('#4f9f55', { flatShading: false });
  // At the best qualities a cactus has ribs along it.
  const cactusPart = (r, h, caps, sides) => (detail.smooth
    ? ribbed(new THREE.CapsuleGeometry(r, h, 8, 60), 12, 0.06)
    : new THREE.CapsuleGeometry(r, h, seg(caps), seg(sides)));
  for (const [x, z] of scatter(rng, layout, { count: 6, reach: 9, avoid: 1.9, spacing: 2.4, back: true, minOut: 0.8 })) {
    const g = new THREE.Group();
    const h = rng.range(0.7, 1.2);
    put(g, cactusPart(0.13, h, 4, 10), cactus, 0, h / 2 + 0.05, 0);
    for (const side of [-1, 1]) {
      if (!rng.chance(0.75)) continue;
      const ay = rng.range(0.3, 0.6) * h;
      put(g, cactusPart(0.075, 0.16, 4, 8), cactus, side * 0.2, ay, 0, { rot: [0, 0, Math.PI / 2] });
      put(g, cactusPart(0.075, 0.24, 4, 8), cactus, side * 0.3, ay + 0.17, 0);
    }
    if (rng.chance(0.5)) put(g, new THREE.SphereGeometry(0.06, seg(8), seg(6)), mat('#ff6fa0'), 0, h + 0.22, 0);
    put(g, new THREE.SphereGeometry(0.5, seg(12), seg(8)), dune, 0, -0.02, 0, { scale: [1, 0.25, 1] });
    if (detail.extras) g.add(moundDetails(extra, 0.105, 0.5, 0.25, ['#c9a25a', '#b88a3e', '#d9b56a'], 4));
    g.position.set(x, level, z);
    g.rotation.y = rng.range(0, TAU);
    group.add(g);
  }

  const rock = mat('#c9824a');
  place(rng, extra, layout, { count: 8, reach: 8, avoid: 1.1, spacing: 1.4 }, (rng, x, z) => {
    const s = rng.range(0.15, 0.38);
    put(group, stone(s, x, z), rock, x, level + s * 0.15, z, { scale: [1, 0.6, 1], rot: [rng.range(0, 3), rng.range(0, 3), 0] });
  });

  const sandstone = mat('#e8bd74');
  const far = scatter(rng, layout, { count: 2, reach: 13, avoid: 7, spacing: 7, back: true, minOut: 6 });
  for (const [x, z] of far) {
    const s = rng.range(2.0, 3.0);
    put(group, detail.smooth ? pyramid(s, s * 0.95) : new THREE.ConeGeometry(s, s * 0.95, 4), sandstone, x, level + s * 0.45, z, { rot: [0, Math.PI / 4 + rng.range(-0.2, 0.2), 0], cast: false });
  }
}

// ───────────────────────────── Ledové království ─────────────────────────────

function led(group, updates, rng, layout, theme, extra) {
  const level = theme.liquid.level;
  const snow = mat('#f6fbff', { flatShading: false, roughness: 1 });
  const ice = mat('#bfe6fa', { roughness: 0.25 });
  const floes = [];
  place(rng, extra, layout, { count: 16, reach: 8, avoid: 1.6, spacing: 1.2 }, (rng, x, z) => {
    const r = rng.range(0.28, 0.75);
    const sides = rng.int(5, 7); // taken at every quality, so that the next floes stay in place
    const shape = detail.smooth ? disc(r, r * 0.86, 0.14, seedAt(x, z), { wobble: 0.12 }) : new THREE.CylinderGeometry(r, r * 0.86, 0.14, sides);
    const floe = put(group, shape, snow, x, level + 0.03, z, { rot: [0, rng.range(0, TAU), 0] });
    floes.push({ mesh: floe, phase: rng.range(0, TAU) });
  });
  updates.push((time) => { for (const f of floes) f.mesh.position.y = level + 0.03 + Math.sin(time * 1.1 + f.phase) * 0.018; });

  for (const [x, z] of scatter(rng, layout, { count: 7, reach: 11, avoid: 2.3, spacing: 2.6, back: true, minOut: 1.5 })) {
    const s = rng.range(0.6, 1.5);
    const smooth = detail.smooth;
    put(group, smooth ? peak(s * 0.8, s * 1.7, seedAt(x, z, 1)) : new THREE.ConeGeometry(s * 0.8, s * 1.7, 5), ice, x, level + s * 0.6, z, { rot: [rng.range(-0.15, 0.15), rng.range(0, TAU), rng.range(-0.15, 0.15)] });
    put(group, smooth ? peak(s * 0.5, s, seedAt(x, z, 2)) : new THREE.ConeGeometry(s * 0.5, s, 5), ice, x + s * 0.6, level + s * 0.3, z + s * 0.2, { rot: [0, rng.range(0, TAU), 0.2] });
    put(group, smooth ? disc(s * 1.1, s, 0.16, seedAt(x, z, 3)) : new THREE.CylinderGeometry(s * 1.1, s * 1.0, 0.16, 7), snow, x + s * 0.2, level + 0.03, z, {});
  }

  const trunk = mat('#6b4a2c');
  const pine = mat('#2f7d5b');
  for (const [x, z] of scatter(rng, layout, { count: 5, reach: 9, avoid: 2.2, spacing: 2.8, back: true, minOut: 1.4 })) {
    const r = rng.range(0.7, 1.1);
    put(group, new THREE.SphereGeometry(r, seg(14), seg(8)), snow, x, level - r * 0.1, z, { scale: [1, 0.3, 1] });
    const base = level + r * 0.17;
    const h = rng.range(0.9, 1.3);
    put(group, new THREE.CylinderGeometry(0.05, 0.07, 0.25, detail.smooth ? 14 : 6), trunk, x, base + 0.12, z);
    for (let i = 0; i < 3; i++) {
      const cy = base + 0.3 + i * h * 0.26;
      const cr = 0.38 - i * 0.09;
      if (detail.smooth) {
        put(group, firLayer(cr, h * 0.4, seedAt(x, z, i)), pine, x, cy, z);
        put(group, firLayer(cr * 0.72, h * 0.16, seedAt(x, z, i + 3), { tips: 7, depth: 0.14 }), snow, x, cy + h * 0.13, z);
        continue;
      }
      put(group, new THREE.ConeGeometry(cr, h * 0.4, 7), pine, x, cy, z);
      put(group, new THREE.ConeGeometry(cr * 0.72, h * 0.16, 7), snow, x, cy + h * 0.13, z);
    }
  }

  // One snowman who watches the robot.
  const [spot] = scatter(rng, layout, { count: 1, reach: 3.5, avoid: 1.5, spacing: 1, back: true, minOut: 0.6 });
  if (spot) {
    const g = new THREE.Group();
    put(g, detail.smooth ? disc(0.75, 0.66, 0.14, seedAt(spot[0], spot[1])) : new THREE.CylinderGeometry(0.75, 0.66, 0.14, 7), snow, 0, 0.03, 0);
    put(g, new THREE.SphereGeometry(0.26, seg(14), seg(10)), snow, 0, 0.3, 0);
    put(g, new THREE.SphereGeometry(0.19, seg(14), seg(10)), snow, 0, 0.64, 0);
    put(g, new THREE.SphereGeometry(0.14, seg(14), seg(10)), snow, 0, 0.9, 0);
    put(g, new THREE.ConeGeometry(0.03, 0.14, seg(8)), mat('#ff8a3d'), 0, 0.9, 0.18, { rot: [Math.PI / 2, 0, 0] });
    const coal = mat('#2a2f3a');
    for (const ex of [-0.05, 0.05]) put(g, new THREE.SphereGeometry(0.02, seg(6), seg(6)), coal, ex, 0.95, 0.125);
    for (const by of [0.58, 0.68]) put(g, new THREE.SphereGeometry(0.022, seg(6), seg(6)), coal, 0, by, 0.185);
    put(g, new THREE.CylinderGeometry(0.1, 0.1, 0.13, seg(12)), coal, 0, 1.07, 0);
    put(g, new THREE.CylinderGeometry(0.16, 0.16, 0.02, seg(12)), coal, 0, 1.01, 0);
    g.position.set(spot[0], level, spot[1]);
    g.rotation.y = Math.atan2(-spot[0], -spot[1]);
    group.add(g);
    updates.push((time) => { g.position.y = level + Math.sin(time * 1.1) * 0.018; });
  }
}

// ───────────────────────────── Ohnivá sopka ─────────────────────────────

function sopka(group, updates, rng, layout, theme, extra) {
  const level = theme.liquid.level;
  const rock = mat('#3d3843', { roughness: 0.8 });
  const rockLight = mat('#57515e', { roughness: 0.8 });
  place(rng, extra, layout, { count: 14, reach: 9, avoid: 1.15, spacing: 1.4 }, (rng, x, z) => {
    const s = rng.range(0.2, 0.55);
    put(group, stone(s, x, z, { lumps: 0.2, cuts: 4 }), rng.chance(0.5) ? rock : rockLight, x, level + s * 0.1, z, { scale: [1, rng.range(0.5, 1.1), 1], rot: [rng.range(0, 3), rng.range(0, 3), 0] });
  });
  for (const [x, z] of scatter(rng, layout, { count: 6, reach: 11, avoid: 2.4, spacing: 2.8, back: true, minOut: 1.6 })) {
    const s = rng.range(0.5, 1.0);
    const spike = (r, h, k) => (detail.smooth ? peak(r, h, seedAt(x, z, k), { wobble: 0.22, lean: 0.2 }) : new THREE.ConeGeometry(r, h, 5));
    put(group, spike(s * 0.6, s * 2.2, 1), rock, x, level + s * 0.9, z, { rot: [rng.range(-0.2, 0.2), rng.range(0, TAU), rng.range(-0.2, 0.2)] });
    put(group, spike(s * 0.4, s * 1.3, 2), rockLight, x + s * 0.5, level + s * 0.5, z + s * 0.2, { rot: [0.2, rng.range(0, TAU), -0.2] });
  }

  // Bubbles that grow on the lava and pop.
  const bubbleMat = new THREE.MeshBasicMaterial({ color: '#ffb347', toneMapped: false });
  const bubbles = [];
  place(rng, extra, layout, { count: 10, reach: 6, avoid: 0.9, spacing: 1.1 }, (rng, x, z) => bubbles.push({
    mesh: put(group, new THREE.SphereGeometry(0.16, seg(12), seg(8)), bubbleMat, x, level, z, { cast: false }),
    phase: rng.range(0, 1), period: rng.range(2.2, 4.5),
  }));
  updates.push((time) => {
    for (const b of bubbles) {
      const k = ((time / b.period + b.phase) % 1);
      const s = k < 0.85 ? (k / 0.85) : 0;
      b.mesh.scale.set(s, s * 0.6, s);
      b.mesh.visible = s > 0.02;
    }
  });

  // A volcano far behind the level.
  const [far] = scatter(rng, layout, { count: 1, reach: 24, avoid: 14, spacing: 5, back: true, minOut: 15 });
  if (far) {
    const g = new THREE.Group();
    put(g, detail.smooth ? volcano(1.5, 6.5, 6, seedAt(far[0], far[1])) : new THREE.CylinderGeometry(1.5, 6.5, 6, 9), mat('#34303a'), 0, 3, 0, { cast: false });
    put(g, new THREE.CylinderGeometry(1.35, 1.35, 0.1, detail.smooth ? 72 : 9), new THREE.MeshBasicMaterial({ color: '#ff8a1f', toneMapped: false }), 0, 6.02, 0, { cast: false });
    g.add(glowSprite('#ff7a1f', 9, 0.8, [0, 6.6, 0]));
    g.position.set(far[0], level, far[1]);
    group.add(g);
  }
}

// ───────────────────────────── Vesmír ─────────────────────────────

function vesmir(group, updates, rng, layout, theme, extra) {
  // Stars all around. They are far away, so they barely move when the camera turns.
  const base = 1100, count = detail.extras ? base * 2 : base;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const random = i < base ? rng : extra;
    const u = random.range(-1, 1), a = random.range(0, TAU), r = random.range(45, 85);
    const s = Math.sqrt(1 - u * u);
    positions.set([Math.cos(a) * s * r, u * r, Math.sin(a) * s * r], i * 3);
    c.set(random.pick(['#ffffff', '#cfe2ff', '#ffe9c4', '#d9c9ff'])).multiplyScalar(random.range(0.45, 1));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, toneMapped: false, depthWrite: false }));
  group.add(stars);
  updates.push((time) => { stars.rotation.y = time * 0.004; });

  for (const [color, x, y, z, size] of [['#7a3fd0', -22, -16, -26, 46], ['#2a6fd6', 26, -20, -14, 40], ['#d0408f', 4, -26, 12, 36]]) {
    group.add(glowSprite(color, size, 0.28, [x, y, z]));
  }

  // A planet with a ring, deep below the platforms. At the best qualities it is
  // round, with bands of clouds, and the ring has bands too.
  const smooth = detail.smooth;
  const planet = new THREE.Group();
  put(planet, smooth ? new THREE.SphereGeometry(6, 96, 64) : new THREE.IcosahedronGeometry(6, 2 + facets()),
    smooth ? new THREE.MeshStandardMaterial({ map: planetTexture(), roughness: 1 }) : mat('#e08a4f', { roughness: 1 }),
    0, 0, 0, { cast: false }).receiveShadow = false;
  const ringGeometry = new THREE.RingGeometry(7.6, 10.5, seg(48));
  const ringMaterial = new THREE.MeshBasicMaterial({ color: '#f3d3a0', side: THREE.DoubleSide, transparent: true, opacity: 0.55, toneMapped: false });
  if (smooth) {
    radialUv(ringGeometry, 7.6, 10.5);
    ringMaterial.map = ringTexture();
    ringMaterial.color.set('#ffffff');
    ringMaterial.opacity = 0.9;
  }
  const ring = put(planet, ringGeometry, ringMaterial, 0, 0, 0, { cast: false, rot: [Math.PI / 2.3, 0, 0.3] });
  ring.material.userData.noGlow = true;
  ring.receiveShadow = false;
  if (detail.extras) planet.add(atmosphere(6, '#ffa477'));
  planet.position.set(-layout.halfW - 11, -15, -layout.halfH - 9);
  group.add(planet);
  put(group, smooth ? new THREE.SphereGeometry(1.6, 64, 48) : new THREE.IcosahedronGeometry(1.6, 1),
    smooth ? new THREE.MeshStandardMaterial({ map: moonTexture(), roughness: 1 }) : mat('#9fb4d8', { roughness: 1 }),
    layout.halfW + 12, -10, -layout.halfH - 5, { cast: false }).receiveShadow = false;
  updates.push((time) => { planet.rotation.y = time * 0.02; });

  const rockA = mat('#7d8296'), rockB = mat('#5d6276');
  const asteroids = [];
  place(rng, extra, layout, { count: 16, reach: 11, avoid: 1.6, spacing: 1.8 }, (rng, x, z) => {
    const s = rng.range(0.18, 0.7);
    let g = new THREE.IcosahedronGeometry(s, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * rng.range(0.75, 1.2), p.getY(i) * rng.range(0.75, 1.2), p.getZ(i) * rng.range(0.75, 1.2));
    g.computeVertexNormals();
    if (smooth) {
      // The flat shape above is still made: it uses the random numbers that place the next asteroids.
      g.dispose();
      const k = makeRng(seedAt(x, z, 1));
      g = rock(s, seedAt(x, z), { lumps: 0.3, cuts: 2 }).scale(k.range(0.75, 1.2), k.range(0.75, 1.2), k.range(0.75, 1.2));
    }
    const mesh = put(group, g, rng.chance(0.5) ? rockA : rockB, x, rng.range(-3.2, -0.9), z, { cast: false });
    mesh.receiveShadow = false;
    asteroids.push({ mesh, speed: rng.range(-0.4, 0.4), phase: rng.range(0, TAU), y: mesh.position.y });
  });
  updates.push((time) => {
    for (const a of asteroids) {
      a.mesh.rotation.x = time * a.speed;
      a.mesh.rotation.y = time * a.speed * 0.7 + a.phase;
      a.mesh.position.y = a.y + Math.sin(time * 0.5 + a.phase) * 0.12;
    }
  });
}

// Textures of the space world at the best qualities. Each is made once for each
// texture resolution.
const spaceTextures = {};

// Bands of clouds on the big planet, and a big storm in them.
function planetTexture() {
  return (spaceTextures[`planet${detail.texture}`] ??= canvasTexture(512, 256, (c, w, h, k) => {
    const rng = makeRng(31);
    const colors = ['#e08a4f', '#f2a66a', '#c8703d', '#f7c58e', '#d9824a', '#b8613a', '#eeb07a', '#fbd3a2'];
    c.fillStyle = colors[0];
    c.fillRect(0, 0, w, h);
    // Wavy bands. The waves repeat a whole number of times around, so there is no seam.
    for (let y = -4; y < h;) {
      const band = rng.range(4, 20), amp = rng.range(0.5, 3.5), waves = rng.int(2, 7), phase = rng.range(0, TAU);
      const edge = (x, dy) => y + dy + Math.sin(phase + (x / w) * TAU * waves) * amp;
      c.globalAlpha = rng.range(0.6, 1);
      c.fillStyle = rng.pick(colors);
      c.beginPath();
      c.moveTo(0, edge(0, 0));
      for (let x = 4; x <= w; x += 4) c.lineTo(x, edge(x, 0));
      for (let x = w; x >= 0; x -= 4) c.lineTo(x, edge(x, band));
      c.fill();
      y += band * rng.range(0.6, 1);
    }
    // Thin light streaks.
    c.lineWidth = 0.8;
    for (let i = 0; i < 40; i++) {
      const y = rng.range(10, h - 10), amp = rng.range(0.5, 2), waves = rng.int(1, 5), phase = rng.range(0, TAU);
      c.globalAlpha = rng.range(0.1, 0.3);
      c.strokeStyle = rng.chance(0.5) ? '#fff1dc' : '#a8552f';
      c.beginPath();
      for (let x = 0; x <= w; x += 4) c.lineTo(x, y + Math.sin(phase + (x / w) * TAU * waves) * amp);
      c.stroke();
    }
    // The storm: an oval with a dark middle and a light edge.
    c.globalAlpha = 1;
    c.save();
    c.translate(w * 0.3, h * 0.63);
    c.scale(2.1, 1);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 9);
    g.addColorStop(0, '#a8402c');
    g.addColorStop(0.55, '#c95f3d');
    g.addColorStop(0.8, '#f8d2a4');
    g.addColorStop(1, 'rgba(248, 210, 164, 0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, 9, 0, TAU);
    c.fill();
    c.restore();
    // One color at the poles: there all bands meet in one point.
    for (const [from, to] of [[0, h * 0.16], [h, h * 0.84]]) {
      const cap = c.createLinearGradient(0, from, 0, to);
      cap.addColorStop(0, '#d98a52');
      cap.addColorStop(0.35, '#d98a52');
      cap.addColorStop(1, 'rgba(217, 138, 82, 0)');
      c.fillStyle = cap;
      c.fillRect(0, Math.min(from, to), w, Math.abs(to - from));
    }
    // Soft edges between the bands.
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.filter = `blur(${1.2 * k}px)`;
    c.drawImage(c.canvas, 0, 0);
    c.restore();
  }));
}

// Craters on the small moon.
function moonTexture() {
  return (spaceTextures[`moon${detail.texture}`] ??= canvasTexture(256, 128, (c, w, h) => {
    const rng = makeRng(37);
    c.fillStyle = '#9fb4d8';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      const y = rng.range(h * 0.15, h * 0.85), x = rng.range(0, w), r = rng.range(1.5, 8);
      // Wider near the poles, so that the crater is round on the ball.
      const rx = r / Math.cos((y / h - 0.5) * Math.PI);
      for (const dx of [-w, 0, w]) {
        c.fillStyle = 'rgba(64, 80, 120, 0.3)';
        c.beginPath();
        c.ellipse(x + dx, y, rx, r, 0, 0, TAU);
        c.fill();
        c.strokeStyle = 'rgba(235, 242, 255, 0.35)';
        c.lineWidth = r * 0.3;
        c.beginPath();
        c.ellipse(x + dx + rx * 0.12, y + r * 0.12, rx, r, 0, Math.PI * 0.9, Math.PI * 1.9);
        c.stroke();
      }
    }
  }));
}

// Bands of the ring, from its inner edge (left) to its outer edge (right).
function ringTexture() {
  return (spaceTextures.ring ??= canvasTexture(512, 4, (c, w, h) => {
    const rng = makeRng(41);
    const cream = new THREE.Color('#f6dcae'), tan = new THREE.Color('#c99a62'), color = new THREE.Color();
    for (let x = 0; x < w; x++) {
      const t = x / w;
      let a = 0.55 + 0.3 * Math.sin(t * 41 + 1) * Math.sin(t * 13) + rng.range(-0.15, 0.15);
      if (t > 0.6 && t < 0.65) a *= 0.1;           // a gap between two rings
      a *= Math.min(1, t / 0.05, (1 - t) / 0.05); // soft inner and outer edges
      color.copy(cream).lerp(tan, 0.5 + 0.5 * Math.sin(t * 23));
      c.globalAlpha = Math.max(0, Math.min(1, a));
      c.fillStyle = color.getStyle();
      c.fillRect(x, 0, 1, h);
    }
  }, { sharp: false }));
}

// Texture coordinates for a flat ring: u goes from the inner edge (0) to the outer edge (1).
function radialUv(geometry, inner, outer) {
  const pos = geometry.attributes.position, uv = geometry.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (Math.hypot(pos.getX(i), pos.getY(i)) - inner) / (outer - inner), 0.5);
  return geometry;
}

// A soft glow around a planet: brightest at its edge, clear further out.
function atmosphere(radius, color) {
  const material = new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(color) } },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 color;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float a = pow(max(0.0, -dot(normalize(vNormal), normalize(vView))), 2.2);
        gl_FragColor = vec4(color * a * 0.9, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.18, seg(48), seg(24)), material);
  mesh.userData.noAO = true;
  return mesh;
}

const BUILDERS = { louka, poust, led, sopka, vesmir };

/**
 * @param {Function} rng  random numbers of the scenery (see makeRng)
 * @param {Function} extra  random numbers of the things added at high quality
 * @returns {{object: THREE.Group, updates: Array<(time: number) => void>}}
 */
export function buildDecor(theme, layout, rng, extra) {
  const group = new THREE.Group();
  const updates = [];
  BUILDERS[theme.decor](group, updates, rng, layout, theme, extra);
  return { object: group, updates };
}
