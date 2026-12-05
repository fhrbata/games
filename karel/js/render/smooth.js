// Smooth shapes for the best graphics qualities (detail.smooth in quality.js).
//
// The scenery of the first version has flat faces: rocks, tree tops, ice peaks
// and planets are low-poly shapes. The shapes here are round versions of them.
// Each point of a shape has one normal, shared by all faces around it, so the
// light changes softly over the surface and no faces can be seen.
//
// The shapes are a little irregular, so that they look natural. The same seed
// always gives the same shape. The seeds come from the place of a thing (seedAt),
// not from the random numbers of the level, so the scenery stays at the same
// place at every quality.

import * as THREE from 'three';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';
import { TAU, hashString, makeRng } from './util.js';

const simplex = new SimplexNoise({ random: makeRng(7) });

/** A seed for the shape of a thing at (x, z). k tells apart several things at one place. */
export const seedAt = (x, z, k = 0) => hashString(`${x.toFixed(3)}:${z.toFixed(3)}:${k}`);

// Each seed uses another part of the noise.
const offset = (seed) => (seed % 9973) * 0.618;

/**
 * Joins the points that are at the same place and computes the normals there:
 * the faces around a point share one normal, so the surface looks smooth.
 * Keeps only the positions: the shapes here have no texture.
 */
export function weld(geometry) {
  const pos = geometry.attributes.position, old = geometry.index;
  const ids = new Map(), points = [], id = new Uint32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const key = `${Math.round(x * 1e4)}|${Math.round(y * 1e4)}|${Math.round(z * 1e4)}`;
    let n = ids.get(key);
    if (n === undefined) {
      n = points.length / 3;
      ids.set(key, n);
      points.push(x, y, z);
    }
    id[i] = n;
  }
  const index = [];
  const count = old ? old.count : pos.count;
  for (let t = 0; t < count; t += 3) {
    const [a, b, c] = [t, t + 1, t + 2].map((k) => id[old ? old.getX(k) : k]);
    if (a !== b && b !== c && a !== c) index.push(a, b, c); // not the empty faces at a tip
  }
  geometry.dispose();
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  out.setIndex(index);
  out.computeVertexNormals();
  return out;
}

/**
 * Moves each point along its normal by noise: soft bumps on the surface.
 * @param {number} amount  the biggest move
 * @param {number} size  the size of one bump
 * @param {number} octaves  1 = only big bumps; more = smaller bumps on them too
 */
export function bump(geometry, seed, amount, size, octaves = 2) {
  const pos = geometry.attributes.position, nor = geometry.attributes.normal;
  const o = offset(seed);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    let n = 0, total = 0;
    for (let k = 0, f = 1 / size, w = 1; k < octaves; k++, f *= 2.2, w *= 0.45) {
      n += w * simplex.noise3d(x * f + o, y * f - o, z * f + o * 0.5);
      total += w;
    }
    const d = (n / total) * amount;
    pos.setXYZ(i, x + nor.getX(i) * d, y + nor.getY(i) * d, z + nor.getZ(i) * d);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Moves every point with move(x, y, z) -> [x, y, z] and computes the normals again.
function reshape(geometry, move) {
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setXYZ(i, ...move(pos.getX(i), pos.getY(i), pos.getZ(i)));
  geometry.computeVertexNormals();
  return geometry;
}

// Smooth noise around a circle, about -1..1: f(angle, y). bumps = about how many
// bumps there are around. y moves along the noise, for shapes that change with the height.
function around(seed, bumps) {
  const o = offset(seed), f = bumps / 3;
  return (a, y = 0) => simplex.noise3d(Math.cos(a) * f + o, Math.sin(a) * f + o * 0.5, y + o * 0.25);
}

/**
 * A round shape: the profile turned around the y axis.
 * @param {number[][]} profile  [radius, y] points, from the bottom middle around the
 *   outside to the top middle. A point with radius 0 is a tip.
 * @param {number} segments  points around
 * @param {(angle: number, y: number) => number} wobble  changes the radius at a
 *   place: 1 = no change
 */
export function revolve(profile, segments, wobble = null) {
  const pos = [], index = [];
  for (const [r, y] of profile) {
    for (let j = 0; j < segments; j++) {
      const a = (j / segments) * TAU, k = wobble ? wobble(a, y) : 1;
      pos.push(Math.sin(a) * r * k, y, Math.cos(a) * r * k);
    }
  }
  for (let i = 0; i < profile.length - 1; i++) {
    for (let j = 0; j < segments; j++) {
      const a = i * segments + j, b = i * segments + ((j + 1) % segments), c = a + segments, d = b + segments;
      index.push(a, b, c, b, d, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setIndex(index);
  return weld(geometry);
}

// Points of a quarter circle for a profile: a rounded edge.
function arc(profile, cx, cy, r, from, to, steps = 4) {
  for (let i = 0; i <= steps; i++) {
    const t = from + ((to - from) * i) / steps;
    profile.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]);
  }
}

// The distance from the middle to the edge of a square with round corners, at this
// angle: 1 in the middle of a side, more toward a corner. p = how sharp the corners are.
function squircle(a, p) {
  return 1 / (Math.abs(Math.cos(a)) ** p + Math.abs(Math.sin(a)) ** p) ** (1 / p);
}

let sphere = null;
// A ball of radius 1 whose points are shared by the faces: the start of stones and bushes.
function ball() {
  sphere ??= weld(new THREE.IcosahedronGeometry(1, 3));
  return sphere.clone();
}

/** A stone: a ball with a few flattened sides and soft bumps. */
export function rock(radius, seed, { lumps = 0.14, cuts = 3 } = {}) {
  const g = ball();
  const rng = makeRng(seed);
  const planes = [];
  for (let i = 0; i < cuts; i++) {
    const u = rng.range(-1, 1), a = rng.range(0, TAU), s = Math.sqrt(1 - u * u);
    planes.push([new THREE.Vector3(Math.cos(a) * s, u, Math.sin(a) * s), rng.range(0.6, 0.8)]);
  }
  const pos = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    for (const [n, d] of planes) {
      const over = v.dot(n) - d;
      if (over > 0) v.addScaledVector(n, -over * 0.85);
    }
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return bump(g, seed, lumps, 0.7).scale(radius, radius, radius);
}

/** A soft, bumpy ball: a tree top or a bush. */
export function blob(radius, seed, { lumps = 0.2 } = {}) {
  return bump(ball(), seed, lumps, 0.55, 3).scale(radius, radius, radius);
}

/**
 * A peak of ice or rock: a cone with an irregular, soft surface.
 * Its middle is at y = 0, like ConeGeometry.
 */
export function peak(radius, height, seed, { wobble = 0.16, lean = 0.12, segments = 48, rows = 12 } = {}) {
  const h = height / 2;
  const profile = [[0, -h]];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    profile.push([radius * (1 - t) ** 1.15, -h + height * t]);
  }
  const shape = around(seed, 4);
  const g = revolve(profile, segments, (a, y) => 1 + wobble * shape(a, ((y + h) / height) * 1.5));
  return reshape(g, (x, y, z) => {
    const t = (y + h) / height;
    return [x + lean * radius * t * t, y, z];
  });
}

/**
 * A flat round thing with soft edges and an irregular outline: an ice floe or a
 * snowy base. Its middle is at y = 0, like CylinderGeometry.
 */
export function disc(radius, bottom, height, seed, { wobble = 0.1, bumps = 4, edge = 0.45, segments = 48 } = {}) {
  const h = height / 2, e = height * edge;
  const profile = [[0, -h]];
  arc(profile, bottom - e, -h + e, e, -Math.PI / 2, 0);
  arc(profile, radius - e, h - e, e, 0, Math.PI / 2);
  profile.push([Math.max(0, radius - e * 2), h], [0, h]); // the top stays flat up to the edge
  const shape = around(seed, bumps);
  return revolve(profile, segments, (a) => 1 + wobble * shape(a));
}

/**
 * One layer of a fir tree: a cone with a wavy lower edge, like the tips of the
 * branches. It is hollow underneath. Its middle is at y = 0, like ConeGeometry.
 */
export function firLayer(radius, height, seed, { tips = 9, depth = 0.1, segments = 54 } = {}) {
  const h = height / 2;
  const profile = [
    [0, -h + height * 0.3],
    [radius * 0.6, -h + height * 0.1],
    [radius * 0.93, -h],
    [radius, -h + height * 0.04],
    [radius * 0.95, -h + height * 0.1],
  ];
  for (let i = 1; i <= 8; i++) {
    const t = i / 8;
    profile.push([radius * 0.95 * (1 - t), -h + height * (0.1 + 0.9 * t)]);
  }
  const phase = ((seed % 360) * TAU) / 360;
  return revolve(profile, segments, (a, y) => {
    const low = Math.max(0, 1 - (y + h) / (height * 0.7)); // 1 at the edge, 0 higher up
    return 1 + depth * low * Math.cos(tips * a + phase);
  });
}

/**
 * A pyramid with soft edges. Its corners point along x and z, like
 * ConeGeometry(radius, height, 4). Its middle is at y = 0.
 */
export function pyramid(radius, height, { segments = 64, rows = 6 } = {}) {
  const h = height / 2;
  const profile = [[0, -h]];
  for (let i = 0; i <= rows; i++) profile.push([radius * (1 - i / rows), -h + (height * i) / rows]);
  return revolve(profile, segments, (a) => squircle(a + Math.PI / 4, 8) * Math.SQRT1_2 * 1.08);
}

/**
 * A crystal: two pyramids with four sides, joined at their bases, with soft
 * edges. Like OctahedronGeometry(radius) stretched to the height.
 */
export function gem(radius, height, { segments = 96 } = {}) {
  const h = height / 2, round = 0.08; // the part of the height where the middle edge is round
  const profile = [];
  for (const t of [-1, -0.75, -0.5, -0.25, -0.08, -0.04, 0, 0.04, 0.08, 0.25, 0.5, 0.75, 1]) {
    const r = Math.abs(t) >= round
      ? radius * (1 - Math.abs(t))
      : radius * (1 - round + (round / 2) * (1 - (t / round) ** 2));
    profile.push([r, t * h]);
  }
  // Flat sides with narrow round edges: the light shows each side.
  const corner = 1 / (squircle(Math.PI / 4, 14) * Math.SQRT1_2);
  return revolve(profile, segments, (a) => squircle(a + Math.PI / 4, 14) * Math.SQRT1_2 * corner);
}

/**
 * A volcano: a wide mountain with steep upper slopes and a flat top, and gullies
 * down its sides. Its middle is at y = 0, like CylinderGeometry.
 */
export function volcano(top, bottom, height, seed, { segments = 72, rows = 12 } = {}) {
  const h = height / 2;
  const profile = [[0, -h]];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    profile.push([top + (bottom - top) * (1 - t) ** 1.7, -h + height * t]);
  }
  profile.push([top * 0.9, h], [0, h]);
  const gullies = around(seed, 14);
  return revolve(profile, segments, (a, y) => {
    const t = (y + h) / height;
    return 1 + 0.05 * (1 - 0.6 * t) * gullies(a, t * 2);
  });
}

/** Adds ribs along the y axis, like on a cactus. depth = their height, as a part of the radius. */
export function ribbed(geometry, count, depth) {
  const g = weld(geometry);
  return reshape(g, (x, y, z) => {
    const k = 1 + depth * Math.cos(count * Math.atan2(x, z));
    return [x * k, y, z * k];
  });
}

/**
 * A ball of thin, curved twigs: a tumbleweed. Returns parts for mergeParts (util.js).
 * @param {string[]} colors  colors of the twigs
 */
export function twigBall(radius, seed, colors, count = 24) {
  const rng = makeRng(seed);
  const parts = [];
  const u = new THREE.Vector3(), v = new THREE.Vector3(), axis = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    // A bent piece of a circle around a random axis.
    const y = rng.range(-1, 1), a = rng.range(0, TAU), s = Math.sqrt(1 - y * y);
    axis.set(Math.cos(a) * s, y, Math.sin(a) * s);
    u.set(0, 1, 0).cross(axis);
    if (u.lengthSq() < 0.01) u.set(1, 0, 0).cross(axis);
    u.normalize();
    v.crossVectors(axis, u);
    const r = radius * rng.range(0.55, 1), start = rng.range(0, TAU), length = rng.range(2, 4.5);
    const points = [];
    for (let k = 0; k <= 8; k++) {
      const t = start + (length * k) / 8, d = r * rng.range(0.85, 1.12);
      points.push(new THREE.Vector3().addScaledVector(u, Math.cos(t) * d).addScaledVector(v, Math.sin(t) * d));
    }
    const geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, radius * rng.range(0.025, 0.045), 5);
    parts.push({ geometry, color: rng.pick(colors) });
  }
  return parts;
}
