// The animated surface around the path: water, quicksand or lava.
// One shader draws all of them. Only the colors and the speed differ.

import * as THREE from 'three';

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
  col = mix(col, uC, clamp(l1 * 0.55 + l2 * 0.3, 0.0, 1.0) * uLines);
  // Far away the surface fades into the color of the horizon.
  col = mix(col, uFog, smoothstep(uFadeNear, uFadeFar, length(p)));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

export function buildLiquid(theme, radius) {
  const def = theme.liquid;
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uA: { value: new THREE.Color(def.a) },
      uB: { value: new THREE.Color(def.b) },
      uC: { value: new THREE.Color(def.c) },
      uFog: { value: new THREE.Color(theme.horizon) },
      uLines: { value: def.lines },
      uFadeNear: { value: radius + 7 },
      uFadeFar: { value: radius + 46 },
    },
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius + 60, 64), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = def.level;
  mesh.renderOrder = -1;
  return { mesh, update: (time) => { material.uniforms.uTime.value = time * def.speed; } };
}
