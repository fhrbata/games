// Small helpers for the 3D code.

import * as THREE from 'three';
import { detail } from './quality.js';

export const TAU = Math.PI * 2;

// Seeded random numbers (mulberry32). The same seed always gives the same
// numbers, so a level looks the same every time.
export function makeRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.range = (lo, hi) => lo + (hi - lo) * next();
  next.int = (lo, hi) => Math.floor(next.range(lo, hi + 1));
  next.pick = (list) => list[Math.floor(next() * list.length)];
  next.chance = (p) => next() < p;
  return next;
}

export function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

// A texture drawn with the 2D canvas API. The drawing uses width x height units.
// The canvas has more pixels at a higher graphics quality (sharp = true), so the
// texture stays sharp near the camera. draw() gets that factor as the last argument:
// blur and shadowBlur of the canvas do not grow with the scale, so they need it.
export function canvasTexture(width, height, draw, { repeat = false, sharp = true } = {}) {
  const k = sharp ? detail.texture : 1;
  const canvas = document.createElement('canvas');
  canvas.width = width * k;
  canvas.height = height * k;
  const c = canvas.getContext('2d');
  c.scale(k, k);
  draw(c, width, height, k);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = detail.anisotropy;
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

let glow = null;
// A soft round dot, used for glows.
export function glowTexture() {
  glow ??= canvasTexture(128, 128, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.6, 'rgba(255,255,255,0.12)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }, { sharp: false });
  return glow;
}

let blob = null;
// A soft dark spot. It lies on the ground under things, where little light comes.
export function blobTexture() {
  blob ??= canvasTexture(64, 64, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.6)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }, { sharp: false });
  return blob;
}

export function blobMesh(size, opacity) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({ map: blobTexture(), color: '#000000', transparent: true, opacity, depthWrite: false, toneMapped: false }),
  );
  mesh.material.userData.noGlow = true;
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

export function glowSprite(color, size, opacity = 1, position = null) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  sprite.scale.setScalar(size);
  if (position) sprite.position.set(...position);
  return sprite;
}

// Mixes two colors given as hex strings. Returns a THREE.Color.
export function mixColor(a, b, t) {
  return new THREE.Color(a).lerp(new THREE.Color(b), t);
}

// Frees the GPU memory of everything under the object.
// Geometries and materials marked with userData.shared are kept.
export function disposeTree(root) {
  root.traverse((o) => {
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) if (!m.userData.shared) m.dispose();
  });
}

export function setShadows(root, cast = true, receive = true) {
  root.traverse((o) => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = receive; } });
  return root;
}

/**
 * Joins many small parts into one geometry with vertex colors, so that they
 * are drawn at once. Used for small details like grass and pebbles.
 * @param {{geometry: THREE.BufferGeometry, color: string, position?: number[], rotation?: number[], scale?: number|number[], sway?: boolean, base?: number}[]} parts
 *   Each geometry is used once and then freed. Parts with sway move in the wind
 *   (see wind.js): the attribute "sway" is the height of a point above base.
 */
export function mergeParts(parts) {
  const positions = [], normals = [], colors = [], sway = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  for (const part of parts) {
    const g = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry;
    const scale = part.scale ?? 1;
    m.compose(p.fromArray(part.position ?? [0, 0, 0]), q.setFromEuler(e.fromArray([...(part.rotation ?? [0, 0, 0]), 'XYZ'])), typeof scale === 'number' ? s.setScalar(scale) : s.fromArray(scale));
    g.applyMatrix4(m);
    const pos = g.attributes.position.array, nor = g.attributes.normal.array;
    c.set(part.color);
    for (let i = 0; i < pos.length; i++) { positions.push(pos[i]); normals.push(nor[i]); }
    for (let i = 0; i < pos.length / 3; i++) {
      colors.push(c.r, c.g, c.b);
      sway.push(part.sway ? Math.max(0, pos[i * 3 + 1] - (part.base ?? 0)) : 0);
    }
    g.dispose();
    part.geometry.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  out.setAttribute('sway', new THREE.Float32BufferAttribute(sway, 1));
  return out;
}
