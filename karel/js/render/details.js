// Small details on the floor tiles at high quality: grass and flowers, pebbles,
// snow and icicles. On the top of a tile they stay in the corners, away from the
// robot, from the things on the tile and from the way to the next tile.

import * as THREE from 'three';
import { TAU, hashString, makeRng, mergeParts } from './util.js';
import { windy } from './wind.js';
import { detail } from './quality.js';

let solidMat = null, glowMat = null;
// One material for all details of all levels.
function materials() {
  solidMat ??= windy(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true }), 3);
  glowMat ??= new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  solidMat.userData.shared = glowMat.userData.shared = true;
  // Flat faces like the rest of the low-poly scenery, smooth at the best qualities.
  if (solidMat.flatShading === detail.smooth) {
    solidMat.flatShading = !detail.smooth;
    solidMat.needsUpdate = true;
  }
  return { solidMat, glowMat };
}

function shade(hex, amount) {
  return '#' + new THREE.Color(hex).offsetHSL(0, 0, amount).getHexString();
}

// A random spot near corner i (0..3) of the tile.
function corner(rng, i) {
  return [(i & 1 ? 1 : -1) * rng.range(0.36, 0.43), (i & 2 ? 1 : -1) * rng.range(0.36, 0.43)];
}

// Thin blades that lean out from one point.
export function tuft(parts, rng, x, z, colors, height = 0.075) {
  const blades = rng.int(4, 7);
  for (let i = 0; i < blades; i++) {
    const h = height * rng.range(0.6, 1.3), a = rng.range(0, TAU), lean = rng.range(0.15, 0.55);
    const out = 0.01 + Math.sin(lean) * h / 2;
    parts.push({
      geometry: new THREE.ConeGeometry(0.011, h, 3),
      color: rng.pick(colors),
      position: [x + Math.cos(a) * out, Math.cos(lean) * h / 2, z + Math.sin(a) * out],
      rotation: [Math.sin(a) * lean, rng.range(0, TAU), -Math.cos(a) * lean],
      sway: true,
    });
  }
}

export function flower(parts, rng, x, z) {
  const h = rng.range(0.06, 0.09);
  parts.push({ geometry: new THREE.CylinderGeometry(0.004, 0.005, h, detail.smooth ? 6 : 4), color: '#4f9a35', position: [x, h / 2, z], sway: true });
  parts.push({ geometry: new THREE.IcosahedronGeometry(0.017, detail.smooth ? 2 : 0), color: rng.pick(['#ffffff', '#ffe14d', '#ff8fb1', '#c7a6ff']), position: [x, h, z], scale: [1, 0.7, 1], sway: true });
}

export function pebble(parts, rng, x, z, colors, size = 0.03) {
  const r = size * rng.range(0.6, 1.2);
  parts.push({
    geometry: detail.smooth ? new THREE.IcosahedronGeometry(r, 1) : new THREE.DodecahedronGeometry(r, 0),
    color: rng.pick(colors),
    position: [x, r * 0.25, z],
    rotation: [rng.range(0, 1), rng.range(0, TAU), rng.range(0, 1)],
    scale: [1, 0.55, rng.range(0.7, 1.1)],
  });
}

// Icicles hang under the edge of the tile on the sides that face the water.
function icicles(parts, rng, open) {
  [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([dx, dz], side) => {
    if (!open[side]) return;
    for (let i = rng.int(3, 6); i > 0; i--) {
      const t = rng.range(-0.4, 0.4), h = rng.range(0.08, 0.24);
      parts.push({
        geometry: new THREE.ConeGeometry(rng.range(0.013, 0.022), h, detail.smooth ? 10 : 5),
        color: rng.pick(['#e8f7ff', '#cfeeff', '#ffffff']),
        position: [dx ? dx * 0.465 : t, -0.155 - h / 2, dz ? dz * 0.465 : t],
        rotation: [Math.PI, rng.range(0, TAU), 0],
      });
    }
  });
}

const SURFACES = {
  grass(parts, glow, rng, tile, { top }) {
    if (!top) return;
    const colors = [shade(tile.top[1], -0.1), shade(tile.top[0], -0.04), shade(tile.top[0], 0.06), '#5aa83a'];
    for (let i = 0; i < 4; i++) {
      if (!rng.chance(0.75)) continue;
      const [x, z] = corner(rng, i);
      tuft(parts, rng, x, z, colors);
      if (rng.chance(0.3)) flower(parts, rng, x + rng.range(-0.035, 0.035), z + rng.range(-0.035, 0.035));
    }
  },
  sand(parts, glow, rng, tile, { top }) {
    if (!top) return;
    const colors = ['#e2b878', '#c99a5b', '#f3d9a4', '#b98a52'];
    for (let i = 0; i < 4; i++) {
      if (rng.chance(0.55)) {
        const [x, z] = corner(rng, i);
        pebble(parts, rng, x, z, colors);
        if (rng.chance(0.5)) pebble(parts, rng, x + rng.range(-0.05, 0.05), z + rng.range(-0.05, 0.05), colors, 0.018);
      } else if (rng.chance(0.25)) {
        const [x, z] = corner(rng, i);
        tuft(parts, rng, x, z, ['#c9a25a', '#b88a3e', '#d9b56a'], 0.06);
      }
    }
  },
  snow(parts, glow, rng, tile, { top, open }) {
    icicles(parts, rng, open);
    if (!top) return;
    for (let i = 0; i < 4; i++) {
      if (!rng.chance(0.5)) continue;
      const [x, z] = corner(rng, i);
      const r = rng.range(0.035, 0.06);
      parts.push({ geometry: new THREE.IcosahedronGeometry(r, detail.smooth ? 2 : 1), color: '#ffffff', position: [x, 0, z], scale: [1, 0.5, rng.range(0.8, 1.2)] });
      if (rng.chance(0.4)) {
        parts.push({ geometry: new THREE.ConeGeometry(0.014, 0.07, detail.smooth ? 8 : 4), color: '#bfe6fa', position: [x + 0.03, 0.03, z], rotation: [rng.range(-0.3, 0.3), 0, rng.range(-0.3, 0.3)] });
      }
    }
  },
  rock(parts, glow, rng, tile, { top }) {
    if (!top) return;
    const colors = ['#4a4550', '#57515e', '#3d3843', '#6a6470'];
    for (let i = 0; i < 4; i++) {
      if (!rng.chance(0.6)) continue;
      const [x, z] = corner(rng, i);
      pebble(parts, rng, x, z, colors, 0.035);
      if (rng.chance(0.35)) glow.push({ geometry: new THREE.IcosahedronGeometry(0.011, 0), color: rng.pick(['#ff7a1f', '#ffb347']), position: [x + rng.range(-0.04, 0.04), 0.008, z + rng.range(-0.04, 0.04)] });
    }
  },
};

/**
 * One mesh (or two, with glowing parts) from the parts that tuft(), flower() and pebble() made.
 * @returns {THREE.Group|null}
 */
export function detailMesh(parts, glow = []) {
  if (!parts.length && !glow.length) return null;
  const { solidMat, glowMat } = materials();
  const group = new THREE.Group();
  if (parts.length) {
    const mesh = new THREE.Mesh(mergeParts(parts), solidMat);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  if (glow.length) group.add(new THREE.Mesh(mergeParts(glow), glowMat));
  return group;
}

/**
 * The details of one floor tile, or null when it has none.
 * @param {object} theme  from themes.js
 * @param {string} seed  the same seed gives the same details
 * @param {{top: boolean, open: boolean[]}} where  top = the top of the tile is free;
 *   open = which sides (north, east, south, west) have no tile next to them
 */
export function buildTileDetails(theme, seed, where) {
  const make = SURFACES[theme.tile.surface];
  if (!make) return null;
  const parts = [], glow = [];
  make(parts, glow, makeRng(hashString(seed)), theme.tile, where);
  return detailMesh(parts, glow);
}
