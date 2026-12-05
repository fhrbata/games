// The animated surface around the path: water, quicksand or lava.
// One shader draws all of them. Only the colors and the speed differ.
//
// With detail.waves (quality 5 and more) it also has light shallow water and
// moving foam near the land (see shore.js), and glints of the sun on the waves.
// Lava glows there.

import * as THREE from 'three';
import { detail } from './quality.js';
import { glowBoost } from './glow.js';

const VERTEX = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAGMENT = /* glsl */ `
uniform float uTime;
uniform vec3 uA;
uniform vec3 uB;
uniform vec3 uC;
uniform vec3 uFog;
uniform float uLines;
uniform float uFadeNear;
uniform float uFadeFar;
varying vec3 vWorld;
#ifdef WAVES
uniform vec3 uShallow;
uniform vec3 uFoam;
uniform float uBands;
uniform float uGlint;
uniform float uGlow;
uniform float uHalf;
uniform sampler2D uNear;
uniform sampler2D uFar;
uniform float glowBoost;
#endif

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
#ifdef WAVES
// Like noise(), but smooth enough to take the slope of it.
float smoothNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// Height of the small waves.
float waveHeight(vec2 p, float t) {
  return smoothNoise(p * 2.2 + vec2(t * 0.35, t * 0.2)) * 0.6
       + smoothNoise(p * 5.3 - vec2(t * 0.45, -t * 0.3)) * 0.3
       + smoothNoise(p * 11.0 + vec2(-t * 0.6, t * 0.5)) * 0.15;
}
#endif
void main() {
  vec2 p = vWorld.xz;
  float t = uTime;
  float n1 = noise(p * 0.5 + vec2(t * 0.10, t * 0.06));
  float n2 = noise(p * 1.15 - vec2(t * 0.08, -t * 0.05) + n1 * 0.8);
  float n3 = noise(p * 2.6 + vec2(-t * 0.12, t * 0.09) + n2);
  float n = n1 * 0.55 + n2 * 0.45;
  vec3 col = mix(uA, uB, smoothstep(0.28, 0.72, n));
  // Thin bright lines: ripples on water, glowing cracks on lava.
  float l1 = 1.0 - smoothstep(0.0, 0.045, abs(n2 - 0.5));
  float l2 = 1.0 - smoothstep(0.0, 0.03, abs(n3 - 0.5));
  float lines = clamp(l1 * 0.55 + l2 * 0.3, 0.0, 1.0) * uLines;
#ifdef WAVES
  // How near the land is: 0 = far, 0.5 = at the shore, 1 = under the land.
  vec2 fuv = vec2(0.5 + p.x / (2.0 * uHalf), 0.5 - p.y / (2.0 * uHalf));
  float inside = step(0.0, fuv.x) * step(fuv.x, 1.0) * step(0.0, fuv.y) * step(fuv.y, 1.0);
  float near = texture2D(uNear, fuv).r * inside;
  float far = texture2D(uFar, fuv).r * inside;
  // Light shallow water around the land.
  col = mix(col, uShallow, smoothstep(0.0, 0.42, far) * 0.85);
  col = mix(col, uC, lines * (1.0 - 0.5 * smoothstep(0.1, 0.4, far)));
  // Foam: a ring along the shore and lines of foam that move to the shore.
  float wobble = noise(p * 1.3 + vec2(t * 0.15, -t * 0.1));
  float wave = sin(far * 52.0 - t * 1.8 + wobble * 1.4);
  float bands = smoothstep(0.84, 0.97, wave) * smoothstep(0.04, 0.12, far) * (1.0 - smoothstep(0.3, 0.42, far));
  bands *= smoothstep(0.22, 0.5, noise(p * 2.2 + vec2(-t * 0.2, t * 0.25))) * uBands;
  float edge = near + (noise(p * 9.0 + vec2(t * 0.6, -t * 0.4)) - 0.5) * 0.12;
  float ring = smoothstep(0.31, 0.35, edge) * 0.9 + smoothstep(0.1, 0.32, near) * 0.22;
  float foam = clamp(max(ring, bands * 0.6), 0.0, 1.0);
  col = mix(col, uFoam, foam);
  // Glints of the sun on the small waves. The sun of the glints is always in
  // front of the camera, so that they can be seen.
  float e = 0.03;
  float h0 = waveHeight(p, t);
  vec3 normal = normalize(vec3((h0 - waveHeight(p + vec2(e, 0.0), t)) / e * 0.05, 1.0, (h0 - waveHeight(p + vec2(0.0, e), t)) / e * 0.05));
  vec3 view = normalize(cameraPosition - vWorld);
  vec2 ahead = normalize(-cameraPosition.xz + vec2(0.0001));
  vec3 sun = normalize(vec3(ahead.x * 0.75, 0.66, ahead.y * 0.75));
  float facing = max(dot(reflect(-view, normal), sun), 0.0);
  // Glints come in groups: some parts of the water sparkle, others do not.
  float sparkle = smoothstep(0.5, 0.8, noise(p * 0.7 + vec2(t * 0.07, -t * 0.04)));
  float glint = pow(facing, 2500.0) * 1.3 * sparkle + pow(facing, 60.0) * 0.04;
  col += vec3(glint * uGlint * (1.0 - foam) * glowBoost);
  // Lava: the bright parts glow.
  col *= mix(1.0, glowBoost, uGlow * clamp(lines * 1.2 + foam * 0.7, 0.0, 1.0));
#else
  col = mix(col, uC, lines);
#endif
  // Far away the surface fades into the color of the horizon.
  col = mix(col, uFog, smoothstep(uFadeNear, uFadeFar, length(p)));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

/**
 * @param {object} theme
 * @param {number} radius  half of the size of the level
 * @returns {{mesh: THREE.Mesh, update: Function, setShore: Function}}
 *   setShore(field) gives it the land texture from shore.js
 */
export function buildLiquid(theme, radius) {
  const def = theme.liquid;
  const waves = detail.waves && def.waves;
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    toneMapped: false,
    defines: waves ? { WAVES: 1 } : {},
    uniforms: {
      uTime: { value: 0 },
      uA: { value: new THREE.Color(def.a) },
      uB: { value: new THREE.Color(def.b) },
      uC: { value: new THREE.Color(def.c) },
      uFog: { value: new THREE.Color(theme.horizon) },
      uLines: { value: def.lines },
      uFadeNear: { value: radius + 7 },
      uFadeFar: { value: radius + 46 },
      ...(waves ? {
        uShallow: { value: new THREE.Color(def.waves.shallow) },
        uFoam: { value: new THREE.Color(def.waves.foam) },
        uBands: { value: def.waves.bands },
        uGlint: { value: def.waves.glint },
        uGlow: { value: def.waves.glow },
        uHalf: { value: 1 },
        uNear: { value: null },
        uFar: { value: null },
        glowBoost,
      } : {}),
    },
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius + 60, 64), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = def.level;
  mesh.renderOrder = -1;
  mesh.userData.noShore = true;
  mesh.userData.noAO = true;
  return {
    mesh,
    waves,
    update: (time) => { material.uniforms.uTime.value = time * def.speed; },
    setShore(field) {
      if (!waves) return;
      material.uniforms.uNear.value = field.near;
      material.uniforms.uFar.value = field.far;
      material.uniforms.uHalf.value = field.half;
    },
  };
}

// A clear surface just above the liquid. It shows only the shadows that fall on it.
export function buildLiquidShadows(theme, radius) {
  const def = theme.liquid;
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(radius + 16, 64),
    new THREE.ShadowMaterial({ color: def.shadow, opacity: def.shadowOpacity, depthWrite: false }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = def.level + 0.004;
  mesh.receiveShadow = true;
  mesh.renderOrder = -1; // under the foam around the tiles
  mesh.userData.noShore = true;
  return mesh;
}
