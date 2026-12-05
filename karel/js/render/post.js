// Effects on the whole picture, at quality 7 and more:
//   - bloom: a soft halo around glowing things (see glow.js),
//   - a little more color, and a vignette (darker corners),
//   - at quality 8 and more, ambient occlusion: soft shadows in corners and where
//     things touch.
// There is no tone mapping, like without the effects: the colors stay the same.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// GTAO draws the normals of the scene to find the corners. Glows, beams, foam and
// other things that do not write depth must not darken anything, so they are
// hidden for that drawing. GTAO can run at a lower resolution: its shadows are soft anyway.
class ContactShadowPass extends GTAOPass {
  scale = 0.5;

  _overrideVisibility() {
    super._overrideVisibility();
    const cache = this._visibilityCache;
    this.scene.traverse((o) => {
      if (!o.visible) return;
      if (o.isSprite || (o.isMesh && (o.material.depthWrite === false || o.userData.noAO))) {
        o.visible = false;
        cache.push(o);
      }
    });
  }

  setSize(width, height) {
    this.fullSize = [width, height];
    super.setSize(Math.max(1, Math.round(width * this.scale)), Math.max(1, Math.round(height * this.scale)));
  }

  setScale(scale) {
    if (scale === this.scale) return;
    this.scale = scale;
    if (this.fullSize) this.setSize(...this.fullSize);
  }
}

const FINISH = {
  uniforms: {
    tDiffuse: { value: null },
    aspect: { value: 1 },
    saturation: { value: 1.08 },
    vignette: { value: 0.15 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float aspect;
    uniform float saturation;
    uniform float vignette;
    varying vec2 vUv;
    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      float gray = dot(color.rgb, vec3(0.2126, 0.7152, 0.0722));
      color.rgb = max(mix(vec3(gray), color.rgb, saturation), 0.0);
      vec2 q = (vUv - 0.5) * vec2(aspect, 1.0);
      color.rgb *= 1.0 - vignette * smoothstep(0.45, 1.1, length(q));
      gl_FragColor = color;
    }`,
};

export class PostEffects {
  /**
   * @param {THREE.WebGLRenderer} renderer
   * @param {THREE.Scene} scene
   * @param {THREE.Camera} camera
   */
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    const size = renderer.getSize(new THREE.Vector2());
    // The first buffer is multisampled: smooth edges, like the antialias of the canvas.
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(renderer, target);
    this.composer.setPixelRatio(renderer.getPixelRatio());
    this.composer.setSize(size.x, size.y);

    this.composer.addPass(new RenderPass(scene, camera));
    this.ao = new ContactShadowPass(scene, camera, size.x, size.y);
    this.ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.4, thickness: 1.5, scale: 1.15, samples: 16 });
    this.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
    this.ao.blendIntensity = 0.85;
    this.composer.addPass(this.ao);
    // Only light brighter than lit white surfaces blooms: glowing things (see glow.js).
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.45, 0.35, 1.3);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.finish = new ShaderPass(FINISH);
    this.composer.addPass(this.finish);
  }

  /** @param {object} q  the quality, see quality.js */
  configure(q) {
    this.ao.enabled = q.ao;
    this.ao.setScale(q.aoScale);
  }

  setSize(width, height, pixelRatio) {
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);
    this.finish.uniforms.aspect.value = width / Math.max(1, height);
  }

  render(dt) { this.composer.render(dt); }

  dispose() {
    for (const pass of this.composer.passes) pass.dispose?.();
    this.composer.dispose();
  }
}
