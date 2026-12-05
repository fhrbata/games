// Shine for the high quality picture.
//
// Glowing things (lamps, portals, crystals, sparks) get brighter than white, so
// that the bloom effect puts a soft halo around them. All of them share one
// value, glowBoost: 1 at low and medium quality (no change), more at high.
//
// The robot also gets a thin light rim on its outline, so it stands out.

/** How much brighter glowing things are. Set by the view. */
export const glowBoost = { value: 1 };
/** Strength of the light rim on the robot. Set by the view. */
export const rimStrength = { value: 0 };

function patch(material, key, change) {
  material.needsUpdate = true;
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer);
    change(shader);
  };
  const keyBefore = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => keyBefore() + key;
  material.userData[key] = true;
  return material;
}

/**
 * Marks a material as glowing. For MeshStandardMaterial only its emissive light
 * glows; for the other materials (basic, sprite, points) the whole color.
 * @param {number} amount  1 = full glow, less for a weaker glow
 */
export function glowing(material, amount = 1) {
  if (material.userData.glow) return material;
  material.userData.glow = true;
  const k = amount.toFixed(2);
  return patch(material, `glow${k}`, (shader) => {
    shader.uniforms.glowBoost = glowBoost;
    const boost = `mix( 1.0, glowBoost, ${k} )`;
    const standard = shader.fragmentShader.includes('#include <emissivemap_fragment>');
    shader.fragmentShader = 'uniform float glowBoost;\n' + (standard
      ? shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= ${boost};`)
      : shader.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>\n\tgl_FragColor.rgb *= ${boost};`));
  });
}

/**
 * Marks the glowing materials of a whole tree of objects: unlit materials that
 * ignore tone mapping, and materials with strong emissive light. A material with
 * userData.noGlow stays as it is. A material with userData.glowAmount glows that much.
 */
export function markGlow(root) {
  root.traverse((o) => {
    for (const m of [o.material ?? []].flat()) {
      if (m.userData.glow || m.userData.noGlow) continue;
      if (m.userData.glowAmount !== undefined) { glowing(m, m.userData.glowAmount); continue; }
      const unlit = (m.isMeshBasicMaterial || m.isPointsMaterial) && m.toneMapped === false;
      const lit = m.isMeshStandardMaterial && m.emissiveIntensity > 0.5 && m.emissive.r + m.emissive.g + m.emissive.b > 0.05;
      if (unlit || lit) glowing(m);
    }
  });
}

/** Adds a white light rim to a MeshStandardMaterial: the outline shines a little. */
export function rimmed(material) {
  if (material.userData.rim) return material;
  return patch(material, 'rim', (shader) => {
    shader.uniforms.rimStrength = rimStrength;
    shader.fragmentShader = 'uniform float rimStrength;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
	float rimEdge = 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) );
	totalEmissiveRadiance += vec3( pow( rimEdge, 3.0 ) * rimStrength );`);
  });
}
