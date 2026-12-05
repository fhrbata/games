// Wind for grass, flowers and reeds, at quality 6 and more.
//
// The parts that move have the attribute "sway" (see mergeParts in util.js):
// the height of a point above the ground. The higher a point, the more it moves.

/** Time of the wind and its strength (0 = no wind). Set by the view every frame. */
export const wind = { time: { value: 0 }, strength: { value: 0 } };

/**
 * Makes a material move in the wind.
 * @param {THREE.Material} material  its geometry must have the attribute "sway"
 * @param {number} bend  how much it bends: the move is sway * sway * bend
 */
export function windy(material, bend) {
  if (material.userData.wind) return material;
  material.userData.wind = true;
  const own = { value: bend };
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer);
    shader.uniforms.windTime = wind.time;
    shader.uniforms.windStrength = wind.strength;
    shader.uniforms.windBend = own;
    shader.vertexShader = 'attribute float sway;\nuniform float windTime;\nuniform float windStrength;\nuniform float windBend;\n'
      + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
	{
		vec4 windAt = modelMatrix * vec4( transformed, 1.0 );
		float gust = sin( windTime * 1.6 + windAt.x * 0.8 + windAt.z * 0.5 ) * 0.7 + sin( windTime * 3.7 + windAt.x * 2.3 - windAt.z * 1.7 ) * 0.3;
		float windMove = sway * sway * windBend * windStrength * ( 0.55 + 0.45 * gust );
		transformed.x += windMove;
		transformed.z += windMove * 0.4;
	}`);
  };
  const keyBefore = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => keyBefore() + 'wind';
  material.needsUpdate = true;
  return material;
}
