// Graphics quality, from 1 (fastest) to 10 (most beautiful). Each level has
// everything of the level below it, and a little more:
//
//    1  smaller picture, no shadows
//    2  full size picture
//    3  shadows
//    4  sharper picture, bigger shadow map: the look of the first version of the game
//    5  light and reflections from the sky, shadows, waves and foam on the water
//    6  grass, pebbles, snow and icicles on the tiles, more scenery, wind, animals
//    7  glow around lamps, portals, crystals and lava (bloom), richer colors
//    8  smooth shapes instead of flat faces (smooth.js), soft shadows in corners
//       (ambient occlusion), light rim on the robot
//    9  even rounder shapes, sharper textures, big soft shadows that reach the scenery
//   10  everything at full resolution
//
// The player chooses the level in the settings. "auto" (the default) picks it from
// what the device tells about itself, and lowers it when the game runs slowly.

export const MIN_QUALITY = 1;
export const MAX_QUALITY = 10;
/** The level that looks like the first version of the game. */
export const CLASSIC_QUALITY = 4;

/** A whole number from MIN_QUALITY to MAX_QUALITY, or null for anything else. */
export function toQuality(value) {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return Number.isInteger(n) && n >= MIN_QUALITY && n <= MAX_QUALITY ? n : null;
}

/**
 * What a quality level turns on.
 * @param {number} level  1..10
 */
export function preset(level) {
  const q = toQuality(level) ?? CLASSIC_QUALITY;
  return {
    level: q,
    // [min, max]: the pixel ratio of the screen is kept in this range
    pixelRatio: q === 1 ? [0.75, 0.75] : q === 2 ? [1, 1] : q === 3 ? [1, 1.5] : q <= 8 ? [1, 2] : q === 9 ? [1.25, 2] : [1.5, 2],
    shadows: q >= 3,
    shadowMap: q >= 9 ? 4096 : q >= 4 ? 2048 : 1024,  // size of the shadow map in pixels
    shadowSoftness: q >= 9 ? 2.5 : q >= 6 ? 1.6 : 1,  // blur of the shadow edge, in shadow map pixels
    shadowReach: q >= 9 ? 7 : q >= 6 ? 4.5 : 2.5,     // how far around the level the shadows reach, in tiles
    blob: q <= 2 || q >= 5,  // a soft dark spot under the robot: its shadow without shadows, or a softer one
    envLight: q >= 5,        // light and reflections from the sky
    liquidShadows: q >= 5,   // shadows on water, sand and lava
    waves: q >= 5,           // waves, foam and shallow water by the shores, glints of the sun
    round: q >= 10 ? 3 : q >= 9 ? 2.5 : q >= 8 ? 2 : q >= 6 ? 1.25 : q >= 2 ? 1 : 0.75, // segments of round shapes, 1 = the first version
    bevel: q >= 9 ? 2 : q >= 8 ? 1 : q >= 2 ? 0 : -1, // segments of rounded corners, added to the first version
    smooth: q >= 8,          // smooth shapes instead of the low-poly ones with flat faces
    texture: q >= 9 ? 4 : q >= 5 ? 2 : 1,             // resolution of the textures, 1 = the first version
    extras: q >= 6,          // small details on the tiles, more scenery
    wind: q >= 6,            // grass, reeds and leaves move in the wind
    life: q >= 6,            // butterflies, fish, birds, ...
    post: q >= 7,            // effects on the whole picture: bloom, tone mapping, colors (post.js)
    glow: q >= 7 ? 2.6 : 1,  // glowing things are this many times brighter, for the bloom
    ao: q >= 8,              // soft shadows in corners (ambient occlusion)
    aoScale: q >= 10 ? 1 : 0.5, // resolution of the ambient occlusion
    rim: q >= 8 ? 0.4 : 0,   // light rim on the robot
  };
}

/**
 * The quality the scene is built with. The builders of the 3D models read it,
 * so a new quality shows in full when the scene is built again.
 */
export const detail = { anisotropy: 4, ...preset(MAX_QUALITY) };

/** @param {number} level  1..10 */
export function setDetail(level, anisotropy = detail.anisotropy) {
  Object.assign(detail, preset(level), { anisotropy });
}

/** Number of segments of a round shape. n = the number in the first version. */
export const seg = (n, min = 3) => Math.max(min, Math.round(n * detail.round));

/** Number of segments of a rounded corner (RoundedBoxGeometry). n = the number in the first version. */
export const bevel = (n) => Math.max(1, n + detail.bevel);

/**
 * The quality to start with, from what the device tells about itself.
 * @param {{gpu?: string, coarse?: boolean, cores?: number, memory?: number}} device
 *   gpu = name of the graphics chip, coarse = touch screen, cores = CPU cores, memory = GB of RAM
 */
export function autoQuality({ gpu = '', coarse = false, cores = 8, memory = 8 } = {}) {
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpu)) return 2;
  if (coarse || cores <= 4 || memory <= 4) return 5;
  if (/intel/i.test(gpu)) return 7;
  return 9;
}

/** What the browser tells about the device. */
export function deviceInfo(renderer) {
  let gpu = '';
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
  } catch { /* the name stays unknown */ }
  return {
    gpu,
    coarse: Boolean(window.matchMedia?.('(pointer: coarse)').matches),
    cores: navigator.hardwareConcurrency || 8,
    memory: navigator.deviceMemory || 8,
  };
}

/**
 * The level to use when the frames take averageMs on the given level: one level
 * lower, two when the game is very slow. Null when it cannot go lower.
 */
export function slowerLevel(level, averageMs, slowMs = 34) {
  const q = toQuality(level);
  if (!q || q <= MIN_QUALITY) return null;
  return Math.max(MIN_QUALITY, q - (averageMs > 2 * slowMs ? 2 : 1));
}

/**
 * Watches the time between frames and tells when the game runs too slowly.
 * The first frames after a reset are not counted: building a level and
 * compiling the shaders makes them slow.
 */
export class FrameWatch {
  /**
   * @param {{span?: number, slowMs?: number, warmup?: number}} options
   *   span = seconds of one measurement, slowMs = average frame time that is too slow,
   *   warmup = seconds that are not measured after a reset
   */
  constructor({ span = 3, slowMs = 34, warmup = 2 } = {}) {
    Object.assign(this, { span, slowMs, warmup });
    this.average = 0; // average frame time of the last measurement, in ms
    this.reset();
  }

  reset() {
    this.wait = this.warmup;
    this.sum = 0;
    this.count = 0;
  }

  /**
   * @param {number} ms  time since the last frame
   * @returns {boolean} true when the frames of the last measurement were too slow
   */
  add(ms) {
    if (!(ms > 0) || ms > 500) return false; // the tab was hidden, or the clock jumped
    if (this.wait > 0) { this.wait -= ms / 1000; return false; }
    this.sum += ms;
    this.count++;
    if (this.sum < this.span * 1000) return false;
    this.average = this.sum / this.count;
    this.sum = 0;
    this.count = 0;
    return this.average > this.slowMs;
  }
}
