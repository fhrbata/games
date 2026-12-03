// Scenery around the path. It is only decoration: the robot never touches it.
// Each world has its own set: lily pads, dunes, ice floes, lava rocks, stars.

import * as THREE from 'three';
import { TAU, glowSprite } from './util.js';

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...extra });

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
function scatter(rng, layout, { count, reach = 8, avoid = 1.3, spacing = 1.2, back = false, minOut = 0 }) {
  const spots = [];
  for (let tries = 0; tries < count * 40 && spots.length < count; tries++) {
    const x = rng.range(-layout.halfW - reach, layout.halfW + reach);
    const z = rng.range(-layout.halfH - reach, layout.halfH + reach);
    const out = Math.hypot(Math.max(Math.abs(x) - layout.halfW, 0), Math.max(Math.abs(z) - layout.halfH, 0));
    if (out > reach || out < minOut) continue;
    if (back && z > layout.halfH - 0.5 && Math.abs(x) < layout.halfW + 2.5) continue;
    if (layout.cells.some(([cx, cz]) => Math.hypot(cx - x, cz - z) < avoid)) continue;
    if (spots.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < spacing)) continue;
    spots.push([x, z]);
  }
  return spots;
}

// ───────────────────────────── Zelená louka ─────────────────────────────

function louka(group, updates, rng, layout, theme) {
  const level = theme.liquid.level;
  const padMat = mat('#4fae3c', { flatShading: false, side: THREE.DoubleSide });
  const pads = [];
  for (const [x, z] of scatter(rng, layout, { count: 16, reach: 6, avoid: 0.95, spacing: 0.9 })) {
    const r = rng.range(0.2, 0.36);
    const pad = put(group, new THREE.CircleGeometry(r, 14, 0.25, TAU - 0.6), padMat, x, level + 0.02, z, { cast: false, rot: [-Math.PI / 2, 0, rng.range(0, TAU)] });
    pads.push({ mesh: pad, phase: rng.range(0, TAU) });
    if (rng.chance(0.35)) {
      const flower = new THREE.Group();
      put(flower, new THREE.ConeGeometry(0.09, 0.1, 7), mat(rng.pick(['#ff9ec4', '#ffffff', '#ffd0e4'])), 0, 0.05, 0, { rot: [Math.PI, 0, 0] });
      put(flower, new THREE.SphereGeometry(0.035, 8, 6), mat('#ffd94d'), 0, 0.08, 0);
      flower.position.set(x, level + 0.03, z);
      group.add(flower);
      pads.push({ mesh: flower, phase: pads.at(-1).phase });
    }
  }
  updates.push((time) => { for (const p of pads) p.mesh.position.y = level + 0.025 + Math.sin(time * 1.3 + p.phase) * 0.012; });

  const reedMat = mat('#5c9a3a');
  const tipMat = mat('#7a4a25');
  for (const [x, z] of scatter(rng, layout, { count: 7, reach: 5, avoid: 1.0, spacing: 1.6 })) {
    for (let i = 0; i < rng.int(3, 5); i++) {
      const h = rng.range(0.45, 0.9);
      const rx = x + rng.range(-0.18, 0.18), rz = z + rng.range(-0.18, 0.18);
      put(group, new THREE.CylinderGeometry(0.014, 0.02, h, 5), reedMat, rx, level + h / 2, rz);
      if (rng.chance(0.6)) put(group, new THREE.CapsuleGeometry(0.035, 0.1, 3, 6), tipMat, rx, level + h, rz);
    }
  }

  const rockMat = mat('#98a2a8');
  for (const [x, z] of scatter(rng, layout, { count: 6, reach: 7, avoid: 1.1, spacing: 1.5 })) {
    const s = rng.range(0.18, 0.4);
    put(group, new THREE.DodecahedronGeometry(s, 0), rockMat, x, level + s * 0.2, z, { scale: [1, 0.6, 1], rot: [rng.range(0, 3), rng.range(0, 3), 0] });
  }

  const grass = mat('#7cc94a', { flatShading: false });
  const trunk = mat('#8a5a2e');
  const leaves = [mat('#3f9f3a'), mat('#56b548'), mat('#2f8a3a')];
  for (const [x, z] of scatter(rng, layout, { count: 7, reach: 10, avoid: 2.4, spacing: 3, back: true, minOut: 1.6 })) {
    const r = rng.range(0.7, 1.4);
    put(group, new THREE.SphereGeometry(r, 14, 8), grass, x, level - r * 0.12, z, { scale: [1, 0.32, 1] });
    const trees = rng.int(1, 2);
    for (let i = 0; i < trees; i++) {
      const tx = x + rng.range(-0.35, 0.35) * r, tz = z + rng.range(-0.35, 0.35) * r;
      const h = rng.range(0.5, 0.9);
      const base = level + r * 0.16;
      put(group, new THREE.CylinderGeometry(0.06, 0.09, h, 7), trunk, tx, base + h / 2, tz);
      put(group, new THREE.IcosahedronGeometry(rng.range(0.34, 0.5), 0), rng.pick(leaves), tx, base + h + 0.2, tz, { rot: [rng.range(0, 3), rng.range(0, 3), 0] });
      put(group, new THREE.IcosahedronGeometry(rng.range(0.22, 0.32), 0), rng.pick(leaves), tx + 0.2, base + h + 0.02, tz + 0.1, { rot: [rng.range(0, 3), 0, 0] });
    }
  }
}

// ───────────────────────────── Horká poušť ─────────────────────────────

function poust(group, updates, rng, layout, theme) {
  const level = theme.liquid.level;
  const dune = mat('#f0cc85', { flatShading: false });
  const duneSpots = scatter(rng, layout, { count: 7, reach: 13, avoid: 4.2, spacing: 4, minOut: 3 });
  for (const [x, z] of duneSpots) {
    const r = rng.range(1.4, 3.2);
    put(group, new THREE.SphereGeometry(r, 18, 10), dune, x, level - r * 0.08, z, { scale: [1, rng.range(0.3, 0.42), rng.range(0.6, 0.9)], rot: [0, rng.range(0, 3), 0] });
  }

  const cactus = mat('#4f9f55', { flatShading: false });
  for (const [x, z] of scatter(rng, layout, { count: 6, reach: 9, avoid: 1.9, spacing: 2.4, back: true, minOut: 0.8 })) {
    const g = new THREE.Group();
    const h = rng.range(0.7, 1.2);
    put(g, new THREE.CapsuleGeometry(0.13, h, 4, 10), cactus, 0, h / 2 + 0.05, 0);
    for (const side of [-1, 1]) {
      if (!rng.chance(0.75)) continue;
      const ay = rng.range(0.3, 0.6) * h;
      put(g, new THREE.CapsuleGeometry(0.075, 0.16, 4, 8), cactus, side * 0.2, ay, 0, { rot: [0, 0, Math.PI / 2] });
      put(g, new THREE.CapsuleGeometry(0.075, 0.24, 4, 8), cactus, side * 0.3, ay + 0.17, 0);
    }
    if (rng.chance(0.5)) put(g, new THREE.SphereGeometry(0.06, 8, 6), mat('#ff6fa0'), 0, h + 0.22, 0);
    put(g, new THREE.SphereGeometry(0.5, 12, 8), dune, 0, -0.02, 0, { scale: [1, 0.25, 1] });
    g.position.set(x, level, z);
    g.rotation.y = rng.range(0, TAU);
    group.add(g);
  }

  const rock = mat('#c9824a');
  for (const [x, z] of scatter(rng, layout, { count: 8, reach: 8, avoid: 1.1, spacing: 1.4 })) {
    const s = rng.range(0.15, 0.38);
    put(group, new THREE.DodecahedronGeometry(s, 0), rock, x, level + s * 0.15, z, { scale: [1, 0.6, 1], rot: [rng.range(0, 3), rng.range(0, 3), 0] });
  }

  const stone = mat('#e8bd74');
  const far = scatter(rng, layout, { count: 2, reach: 13, avoid: 7, spacing: 7, back: true, minOut: 6 });
  for (const [x, z] of far) {
    const s = rng.range(2.0, 3.0);
    put(group, new THREE.ConeGeometry(s, s * 0.95, 4), stone, x, level + s * 0.45, z, { rot: [0, Math.PI / 4 + rng.range(-0.2, 0.2), 0], cast: false });
  }
}

// ───────────────────────────── Ledové království ─────────────────────────────

function led(group, updates, rng, layout, theme) {
  const level = theme.liquid.level;
  const snow = mat('#f6fbff', { flatShading: false, roughness: 1 });
  const ice = mat('#bfe6fa', { roughness: 0.25 });
  const floes = [];
  for (const [x, z] of scatter(rng, layout, { count: 16, reach: 8, avoid: 1.6, spacing: 1.2 })) {
    const r = rng.range(0.28, 0.75);
    const floe = put(group, new THREE.CylinderGeometry(r, r * 0.86, 0.14, rng.int(5, 7)), snow, x, level + 0.03, z, { rot: [0, rng.range(0, TAU), 0] });
    floes.push({ mesh: floe, phase: rng.range(0, TAU) });
  }
  updates.push((time) => { for (const f of floes) f.mesh.position.y = level + 0.03 + Math.sin(time * 1.1 + f.phase) * 0.018; });

  for (const [x, z] of scatter(rng, layout, { count: 7, reach: 11, avoid: 2.3, spacing: 2.6, back: true, minOut: 1.5 })) {
    const s = rng.range(0.6, 1.5);
    put(group, new THREE.ConeGeometry(s * 0.8, s * 1.7, 5), ice, x, level + s * 0.6, z, { rot: [rng.range(-0.15, 0.15), rng.range(0, TAU), rng.range(-0.15, 0.15)] });
    put(group, new THREE.ConeGeometry(s * 0.5, s, 5), ice, x + s * 0.6, level + s * 0.3, z + s * 0.2, { rot: [0, rng.range(0, TAU), 0.2] });
    put(group, new THREE.CylinderGeometry(s * 1.1, s * 1.0, 0.16, 7), snow, x + s * 0.2, level + 0.03, z, {});
  }

  const trunk = mat('#6b4a2c');
  const pine = mat('#2f7d5b');
  for (const [x, z] of scatter(rng, layout, { count: 5, reach: 9, avoid: 2.2, spacing: 2.8, back: true, minOut: 1.4 })) {
    const r = rng.range(0.7, 1.1);
    put(group, new THREE.SphereGeometry(r, 14, 8), snow, x, level - r * 0.1, z, { scale: [1, 0.3, 1] });
    const base = level + r * 0.17;
    const h = rng.range(0.9, 1.3);
    put(group, new THREE.CylinderGeometry(0.05, 0.07, 0.25, 6), trunk, x, base + 0.12, z);
    for (let i = 0; i < 3; i++) {
      const cy = base + 0.3 + i * h * 0.26;
      const cr = 0.38 - i * 0.09;
      put(group, new THREE.ConeGeometry(cr, h * 0.4, 7), pine, x, cy, z);
      put(group, new THREE.ConeGeometry(cr * 0.72, h * 0.16, 7), snow, x, cy + h * 0.13, z);
    }
  }

  // One snowman who watches the robot.
  const [spot] = scatter(rng, layout, { count: 1, reach: 3.5, avoid: 1.5, spacing: 1, back: true, minOut: 0.6 });
  if (spot) {
    const g = new THREE.Group();
    put(g, new THREE.CylinderGeometry(0.75, 0.66, 0.14, 7), snow, 0, 0.03, 0);
    put(g, new THREE.SphereGeometry(0.26, 14, 10), snow, 0, 0.3, 0);
    put(g, new THREE.SphereGeometry(0.19, 14, 10), snow, 0, 0.64, 0);
    put(g, new THREE.SphereGeometry(0.14, 14, 10), snow, 0, 0.9, 0);
    put(g, new THREE.ConeGeometry(0.03, 0.14, 8), mat('#ff8a3d'), 0, 0.9, 0.18, { rot: [Math.PI / 2, 0, 0] });
    const coal = mat('#2a2f3a');
    for (const ex of [-0.05, 0.05]) put(g, new THREE.SphereGeometry(0.02, 6, 6), coal, ex, 0.95, 0.125);
    for (const by of [0.58, 0.68]) put(g, new THREE.SphereGeometry(0.022, 6, 6), coal, 0, by, 0.185);
    put(g, new THREE.CylinderGeometry(0.1, 0.1, 0.13, 12), coal, 0, 1.07, 0);
    put(g, new THREE.CylinderGeometry(0.16, 0.16, 0.02, 12), coal, 0, 1.01, 0);
    g.position.set(spot[0], level, spot[1]);
    g.rotation.y = Math.atan2(-spot[0], -spot[1]);
    group.add(g);
    updates.push((time) => { g.position.y = level + Math.sin(time * 1.1) * 0.018; });
  }
}

// ───────────────────────────── Ohnivá sopka ─────────────────────────────

function sopka(group, updates, rng, layout, theme) {
  const level = theme.liquid.level;
  const rock = mat('#3d3843', { roughness: 0.8 });
  const rockLight = mat('#57515e', { roughness: 0.8 });
  for (const [x, z] of scatter(rng, layout, { count: 14, reach: 9, avoid: 1.15, spacing: 1.4 })) {
    const s = rng.range(0.2, 0.55);
    put(group, new THREE.DodecahedronGeometry(s, 0), rng.chance(0.5) ? rock : rockLight, x, level + s * 0.1, z, { scale: [1, rng.range(0.5, 1.1), 1], rot: [rng.range(0, 3), rng.range(0, 3), 0] });
  }
  for (const [x, z] of scatter(rng, layout, { count: 6, reach: 11, avoid: 2.4, spacing: 2.8, back: true, minOut: 1.6 })) {
    const s = rng.range(0.5, 1.0);
    put(group, new THREE.ConeGeometry(s * 0.6, s * 2.2, 5), rock, x, level + s * 0.9, z, { rot: [rng.range(-0.2, 0.2), rng.range(0, TAU), rng.range(-0.2, 0.2)] });
    put(group, new THREE.ConeGeometry(s * 0.4, s * 1.3, 5), rockLight, x + s * 0.5, level + s * 0.5, z + s * 0.2, { rot: [0.2, rng.range(0, TAU), -0.2] });
  }

  // Bubbles that grow on the lava and pop.
  const bubbleMat = new THREE.MeshBasicMaterial({ color: '#ffb347', toneMapped: false });
  const bubbles = scatter(rng, layout, { count: 10, reach: 6, avoid: 0.9, spacing: 1.1 }).map(([x, z]) => ({
    mesh: put(group, new THREE.SphereGeometry(0.16, 12, 8), bubbleMat, x, level, z, { cast: false }),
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
    put(g, new THREE.CylinderGeometry(1.5, 6.5, 6, 9), mat('#34303a'), 0, 3, 0, { cast: false });
    put(g, new THREE.CylinderGeometry(1.35, 1.35, 0.1, 9), new THREE.MeshBasicMaterial({ color: '#ff8a1f', toneMapped: false }), 0, 6.02, 0, { cast: false });
    g.add(glowSprite('#ff7a1f', 9, 0.8, [0, 6.6, 0]));
    g.position.set(far[0], level, far[1]);
    group.add(g);
  }
}

// ───────────────────────────── Vesmír ─────────────────────────────

function vesmir(group, updates, rng, layout) {
  // Stars all around. They are far away, so they barely move when the camera turns.
  const count = 1100;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const u = rng.range(-1, 1), a = rng.range(0, TAU), r = rng.range(45, 85);
    const s = Math.sqrt(1 - u * u);
    positions.set([Math.cos(a) * s * r, u * r, Math.sin(a) * s * r], i * 3);
    c.set(rng.pick(['#ffffff', '#cfe2ff', '#ffe9c4', '#d9c9ff'])).multiplyScalar(rng.range(0.45, 1));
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

  // A planet with a ring, deep below the platforms.
  const planet = new THREE.Group();
  put(planet, new THREE.IcosahedronGeometry(6, 2), mat('#e08a4f', { roughness: 1 }), 0, 0, 0, { cast: false }).receiveShadow = false;
  const ring = put(planet, new THREE.RingGeometry(7.6, 10.5, 48), new THREE.MeshBasicMaterial({ color: '#f3d3a0', side: THREE.DoubleSide, transparent: true, opacity: 0.55, toneMapped: false }), 0, 0, 0, { cast: false, rot: [Math.PI / 2.3, 0, 0.3] });
  ring.receiveShadow = false;
  planet.position.set(-layout.halfW - 11, -15, -layout.halfH - 9);
  group.add(planet);
  put(group, new THREE.IcosahedronGeometry(1.6, 1), mat('#9fb4d8', { roughness: 1 }), layout.halfW + 12, -10, -layout.halfH - 5, { cast: false }).receiveShadow = false;
  updates.push((time) => { planet.rotation.y = time * 0.02; });

  const rockA = mat('#7d8296'), rockB = mat('#5d6276');
  const asteroids = [];
  for (const [x, z] of scatter(rng, layout, { count: 16, reach: 11, avoid: 1.6, spacing: 1.8 })) {
    const s = rng.range(0.18, 0.7);
    const g = new THREE.IcosahedronGeometry(s, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * rng.range(0.75, 1.2), p.getY(i) * rng.range(0.75, 1.2), p.getZ(i) * rng.range(0.75, 1.2));
    g.computeVertexNormals();
    const mesh = put(group, g, rng.chance(0.5) ? rockA : rockB, x, rng.range(-3.2, -0.9), z, { cast: false });
    mesh.receiveShadow = false;
    asteroids.push({ mesh, speed: rng.range(-0.4, 0.4), phase: rng.range(0, TAU), y: mesh.position.y });
  }
  updates.push((time) => {
    for (const a of asteroids) {
      a.mesh.rotation.x = time * a.speed;
      a.mesh.rotation.y = time * a.speed * 0.7 + a.phase;
      a.mesh.position.y = a.y + Math.sin(time * 0.5 + a.phase) * 0.12;
    }
  });
}

const BUILDERS = { louka, poust, led, sopka, vesmir };

/**
 * @returns {{object: THREE.Group, updates: Array<(time: number) => void>}}
 */
export function buildDecor(theme, layout, rng) {
  const group = new THREE.Group();
  const updates = [];
  BUILDERS[theme.decor](group, updates, rng, layout, theme);
  return { object: group, updates };
}
