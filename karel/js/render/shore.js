// Where the land is, for the water shader: tiles, islands, rocks and other things
// that stand in the water are drawn from above into a texture, white on black.
// Two blurred copies of it tell the water how near the land is:
//   near: a little blur, for the foam along the shore,
//   far:  a big blur, for the light shallow water around the land.
// It is made once, when a level is built.

import * as THREE from 'three';

const SIZE = 512;      // pixels of the land texture and of "near"
const FAR_SIZE = 128;  // pixels of "far"
const NEAR_BLUR = 0.16; // in 3D units
const FAR_BLUR = 0.85;

const MASK = new THREE.ShaderMaterial({
  uniforms: { uFloor: { value: 0 } },
  vertexShader: /* glsl */ `
    varying float vY;
    void main() {
      vec4 p = vec4(position, 1.0);
      #ifdef USE_INSTANCING
        p = instanceMatrix * p;
      #endif
      vec4 w = modelMatrix * p;
      vY = w.y;
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    uniform float uFloor;
    varying float vY;
    void main() {
      if (vY < uFloor) discard; // under the surface, or flat on it (lily pads)
      gl_FragColor = vec4(1.0);
    }`,
  depthTest: false,
  depthWrite: false,
  side: THREE.DoubleSide,
});

function blurMaterial(radius) {
  return new THREE.ShaderMaterial({
    defines: { RADIUS: radius },
    uniforms: { tSrc: { value: null }, uStep: { value: new THREE.Vector2() }, uSigma: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tSrc;
      uniform vec2 uStep;
      uniform float uSigma;
      varying vec2 vUv;
      void main() {
        float sum = 0.0, total = 0.0;
        for (int i = -RADIUS; i <= RADIUS; i++) {
          float w = exp(-0.5 * float(i * i) / (uSigma * uSigma));
          sum += texture2D(tSrc, vUv + uStep * float(i)).r * w;
          total += w;
        }
        gl_FragColor = vec4(vec3(sum / total), 1.0);
      }`,
    depthTest: false,
    depthWrite: false,
  });
}

/**
 * @param {THREE.WebGLRenderer} renderer
 * @param {THREE.Object3D[]} objects  what to draw; objects with userData.noShore are left out
 * @param {number} half  the texture covers -half..half on x and z
 * @param {number} level  height of the liquid surface
 * @returns {{near: THREE.Texture, far: THREE.Texture, half: number, landAt: Function, dispose: Function}}
 */
export function buildShoreField(renderer, objects, half, level) {
  const target = (size) => new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: false });
  const mask = target(SIZE), tmp = target(SIZE), near = target(SIZE), tmpFar = target(FAR_SIZE), far = target(FAR_SIZE);

  // Draw the land from straight above. Screen right = +x, screen up = -z.
  const camera = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 100);
  camera.position.set(0, 50, 0);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();

  const scene = new THREE.Scene();
  scene.overrideMaterial = MASK;
  MASK.uniforms.uFloor.value = level + 0.05;
  const hidden = [];
  const parents = [];
  for (const object of objects) {
    object.traverse((o) => {
      if (o.visible && (o.userData.noShore || o.isPoints || o.isSprite || o.isLine)) { o.visible = false; hidden.push(o); }
    });
    parents.push([object, object.parent, object.parent ? object.parent.children.indexOf(object) : -1]);
    scene.add(object); // keeps the world position: the parents are at the origin
  }

  const before = renderer.getRenderTarget();
  const clearColor = renderer.getClearColor(new THREE.Color()), clearAlpha = renderer.getClearAlpha();
  const shadows = renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor(0x000000, 1);
  renderer.setRenderTarget(mask);
  renderer.clear();
  renderer.render(scene, camera);

  // Put the objects back where they were.
  for (const [object, parent, index] of parents) {
    if (!parent) { scene.remove(object); continue; }
    parent.add(object);
    // add() puts it last; move it back to its place.
    parent.children.splice(parent.children.indexOf(object), 1);
    parent.children.splice(index, 0, object);
  }
  for (const o of hidden) o.visible = true;

  // Blur: horizontal, then vertical.
  const quad = new THREE.Mesh(new THREE.BufferGeometry(), null);
  quad.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  quad.geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene();
  quadScene.add(quad);
  const blur = (material, src, dst, dx, dy, sigma) => {
    material.uniforms.tSrc.value = src.texture;
    material.uniforms.uStep.value.set(dx / dst.width, dy / dst.height);
    material.uniforms.uSigma.value = sigma;
    quad.material = material;
    renderer.setRenderTarget(dst);
    renderer.render(quadScene, camera);
  };
  const perUnit = SIZE / (2 * half), farPerUnit = FAR_SIZE / (2 * half);
  const nearSigma = NEAR_BLUR * perUnit, farSigma = FAR_BLUR * farPerUnit;
  const nearMat = blurMaterial(Math.ceil(nearSigma * 3)), farMat = blurMaterial(Math.ceil(farSigma * 3));
  blur(nearMat, mask, tmp, 1, 0, nearSigma);
  blur(nearMat, tmp, near, 0, 1, nearSigma);
  blur(farMat, near, tmpFar, 1, 0, farSigma);
  blur(farMat, tmpFar, far, 0, 1, farSigma);
  // A copy of "far" for the game itself, for example to find free water for a fish.
  const farPixels = new Uint8Array(FAR_SIZE * FAR_SIZE * 4);
  renderer.readRenderTargetPixels(far, 0, 0, FAR_SIZE, FAR_SIZE, farPixels);

  renderer.setRenderTarget(before);
  renderer.setClearColor(clearColor, clearAlpha);
  renderer.shadowMap.autoUpdate = shadows;
  for (const t of [mask, tmp, tmpFar]) t.dispose();
  nearMat.dispose();
  farMat.dispose();
  quad.geometry.dispose();

  return {
    near: near.texture,
    far: far.texture,
    half,
    /** How near the land is at (x, z): 0 = far away, 0.5 = at the shore, 1 = on the land. */
    landAt(x, z) {
      const u = 0.5 + x / (2 * half), v = 0.5 - z / (2 * half);
      if (u < 0 || u >= 1 || v < 0 || v >= 1) return 0;
      return farPixels[(Math.floor(v * FAR_SIZE) * FAR_SIZE + Math.floor(u * FAR_SIZE)) * 4] / 255;
    },
    dispose() { near.dispose(); far.dispose(); },
  };
}
