// Looks of the five worlds: colors, light and what the "nothing" around the
// path is (water, sand, lava or space).
//
// tile.surface: the small details of the floor at high quality (grass, sand, snow, rock).
// liquid.shadow and liquid.shadowOpacity: color and strength of the shadows on the liquid.
// liquid.waves: the liquid at quality 5 and more: shallow = color near the land,
//   foam = color of the foam, bands = how much foam moves to the shore,
//   glint = how much the sun glints on it, glow = how much its bright parts glow.

export const THEMES = {
  louka: {
    // CSS gradient behind the 3D canvas: top, middle, horizon.
    sky: ['#2f98ea', '#8fd4ff', '#d8f3ff'],
    horizon: '#d8f3ff',
    hemi: { sky: '#ffffff', ground: '#86c06a', intensity: 1.25 },
    sun: { color: '#fff3d2', intensity: 2.5, dir: [4, 9, 5] },
    tile: { top: ['#95dc58', '#7cc444'], side: '#b8773f', bottom: '#74431f', kind: 'earth', surface: 'grass' },
    wall: { kind: 'stone', base: '#a3adb3', dark: '#7d878d', cap: '#6cc04a' },
    liquid: { a: '#2488d6', b: '#41a6e8', c: '#d5f1ff', level: -0.3, speed: 1, lines: 0.42, shore: '#eafaff', shadow: '#063a6b', shadowOpacity: 0.4,
      waves: { shallow: '#4fd2e8', foam: '#ffffff', bands: 1, glint: 1, glow: 0 } },
    bridge: { top: '#c99a5b', side: '#8a5a2b' },
    ambient: { kind: 'pollen', color: '#fffbd0' },
    splash: ['#bfe8ff', '#ffffff', '#58b4ef'],
    decor: 'louka',
  },
  poust: {
    sky: ['#3fa6e8', '#bfe3f2', '#ffe2ad'],
    horizon: '#ffe2ad',
    hemi: { sky: '#fff6e0', ground: '#e2a45f', intensity: 1.2 },
    sun: { color: '#fff0c4', intensity: 2.7, dir: [-5, 9, 4] },
    tile: { top: ['#fff0c4', '#f8e3ac'], side: '#d9793b', bottom: '#9c4a1c', kind: 'earth', surface: 'sand' },
    wall: { kind: 'sandstone', base: '#e3a85f', dark: '#b97a3a', cap: '#f3cb80' },
    liquid: { a: '#d79644', b: '#e3aa58', c: '#f2c77c', level: -0.3, speed: 0.35, lines: 0.35, shore: '#b97a34', shadow: '#7a3f0c', shadowOpacity: 0.4,
      waves: { shallow: '#d29245', foam: '#c4823c', bands: 0.2, glint: 0, glow: 0 } },
    bridge: { top: '#b9824a', side: '#7c4f24' },
    ambient: { kind: 'dust', color: '#ffe9b8' },
    splash: ['#f3d391', '#e0b064', '#fff0c8'],
    decor: 'poust',
  },
  led: {
    sky: ['#5f9fe0', '#bcdff8', '#eef8ff'],
    horizon: '#eef8ff',
    hemi: { sky: '#f2f9ff', ground: '#9cc7e8', intensity: 1.3 },
    sun: { color: '#ffffff', intensity: 2.2, dir: [5, 9, -3] },
    tile: { top: ['#fbfdff', '#e2f0fa'], side: '#a6d5f0', bottom: '#5b98c9', kind: 'ice', surface: 'snow' },
    wall: { kind: 'ice', base: '#a9def7', dark: '#6fb7de', cap: '#ffffff' },
    liquid: { a: '#1c5c96', b: '#2a76b4', c: '#bfe4fb', level: -0.3, speed: 0.6, lines: 0.38, shore: '#e8f7ff', shadow: '#05284d', shadowOpacity: 0.4,
      waves: { shallow: '#3ea7d8', foam: '#f4fbff', bands: 1, glint: 0.8, glow: 0 } },
    bridge: { top: '#d7f0fb', side: '#7fbfe3' },
    ambient: { kind: 'snow', color: '#ffffff' },
    splash: ['#e6f7ff', '#ffffff', '#8fcdf2'],
    decor: 'led',
  },
  sopka: {
    sky: ['#1d0b1e', '#7d2318', '#f0641f'],
    horizon: '#f0641f',
    hemi: { sky: '#ffc7a6', ground: '#ff5a1e', intensity: 1.15 },
    sun: { color: '#ffd9b0', intensity: 2.0, dir: [-4, 9, 5] },
    tile: { top: ['#6a6470', '#5d5763'], side: '#3f3a46', bottom: '#b53c10', kind: 'basalt', surface: 'rock' },
    wall: { kind: 'basalt', base: '#3a3540', dark: '#221f27', cap: '#55505c', glow: '#ff7a1f' },
    liquid: { a: '#b02a06', b: '#e8601a', c: '#ffcf4d', level: -0.3, speed: 0.5, lines: 0.62, shore: '#ffb347', shadow: '#4a0e00', shadowOpacity: 0.35,
      waves: { shallow: '#ff7a1f', foam: '#ffd75a', bands: 0.45, glint: 0, glow: 1 } },
    bridge: { top: '#8c8792', side: '#4a4551' },
    ambient: { kind: 'embers', color: '#ffb347' },
    splash: ['#ffe36b', '#ff7d1c', '#ff4a10'],
    decor: 'sopka',
  },
  vesmir: {
    sky: ['#03041a', '#10164a', '#3b1c63'],
    horizon: '#3b1c63',
    hemi: { sky: '#c4d2ff', ground: '#5a3d99', intensity: 1.2 },
    sun: { color: '#ffffff', intensity: 2.4, dir: [5, 9, 4] },
    tile: { top: ['#d3dbec', '#c2cbe0'], side: '#6d7a99', bottom: '#3d4666', kind: 'metal', glow: '#3de3ff' },
    wall: { kind: 'metal', base: '#8792b0', dark: '#4c5674', cap: '#ffcf3d', glow: '#3de3ff' },
    liquid: null,
    bridge: { top: '#9fb0d4', side: '#56628a' },
    ambient: { kind: 'stars', color: '#cfe2ff' },
    splash: ['#ffffff', '#9fd8ff', '#c9b6ff'],
    decor: 'vesmir',
  },
};

// Colors of things that look the same in every world.
export const ITEM_COLORS = {
  crystal: '#49e3ff',
  crystalGlow: '#1aa6d6',
  goal: '#46ffb1',
  goalLocked: '#9aa6d6',
  button: '#ff4d5a',
  buttonOn: '#3ddc6e',
  gate: '#ff4d5a',
  teleport: { T: '#c77dff', U: '#ffa53d' },
  floor: { cervena: '#ff4d5a', modra: '#3d8bff', zelena: '#3ddc6e', zluta: '#ffd23d' },
};

// Body colors the player can choose for the robot.
export const ROBOT_COLORS = ['#ff8a3d', '#ff4d6d', '#3d8bff', '#35c46a', '#a855f7', '#ffc83d', '#22c7c7', '#f472b6'];
