// The 3D view of a level. It draws the world and animates what the robot does.
// It knows nothing about programs. The game screen tells it what happened
// (a result object from game/world.js) and the view plays it.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Animator, ease, lerp } from './anim.js';
import { THEMES, ITEM_COLORS } from './themes.js';
import { buildLiquid, buildLiquidShadows } from './liquid.js';
import { buildShoreField } from './shore.js';
import { buildDecor } from './decor.js';
import { buildLife } from './life.js';
import { wind } from './wind.js';
import { buildTileDetails } from './details.js';
import { buildTile, buildShore, buildWall, buildCrystals, buildGoal, buildButton, buildGate, buildBridge, buildTeleport, buildColorPad } from './props.js';
import { RobotModel } from './robot.js';
import { Effects } from './fx.js';
import { blobMesh, disposeTree, hashString, makeRng } from './util.js';
import { CLASSIC_QUALITY, FrameWatch, detail, preset, setDetail, toQuality } from './quality.js';
import { PostEffects } from './post.js';
import { glowBoost, markGlow, rimStrength } from './glow.js';
import { DIRS } from '../game/world.js';

const CAMERA_FOV = 34;
const CAMERA_AZIMUTH = 0.42;  // radians, turned a little to the right
const CAMERA_POLAR = 0.78;    // radians from straight above
// With envLight, this part of the sky light comes from an environment map.
const ENV_SHARE = 0.6;

export class GameView {
  /**
   * @param {HTMLElement} container  the canvas is added into it
   * @param {{quality?: number}} options  quality 1..10, see quality.js
   */
  constructor(container, { quality = CLASSIC_QUALITY } = {}) {
    this.container = container;
    this.makeRenderer(!preset(quality).post);
    setDetail(quality, this.renderer.capabilities.getMaxAnisotropy());

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 400);
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.enablePan = false;
    this.controls.minPolarAngle = 0.15;
    this.controls.maxPolarAngle = 1.25;
    this.controls.rotateSpeed = 0.6;
    this.controls.addEventListener('start', () => { this.userMovedCamera = true; });
    this.userMovedCamera = false;

    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1);
    this.sun = new THREE.DirectionalLight(0xffffff, 2);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.hemi, this.sun, this.sun.target);

    this.staticGroup = new THREE.Group(); // floor, walls, scenery
    this.itemGroup = new THREE.Group();   // things that change during a run
    this.scene.add(this.staticGroup, this.itemGroup);

    this.robot = new RobotModel();
    this.robotDetail = detail.level;  // the quality the robot was built with
    markGlow(this.robot.root);
    this.scene.add(this.robot.root);
    this.robotBlob = blobMesh(0.8, 0.3);
    this.scene.add(this.robotBlob);
    this.fx = new Effects();
    this.scene.add(...this.fx.objects);

    this.anim = new Animator();      // animations of the run (cleared by cancel)
    this.introAnim = new Animator(); // the level appearing
    this.updates = [];               // idle animations of the level: fn(time)
    this.itemUpdates = [];
    this.items = new Map();          // "x,y" -> things on that cell
    this.pose = { x: 0, y: 0, rot: 0, lift: 0, scale: 1 };
    this.stepTime = 0.7;            // seconds for one step, set by the game screen
    this.runId = 0;
    this.time = 0;
    this.shake = 0;
    this.shakeOffset = new THREE.Vector3();
    this.world = null;
    this.liquid = null;       // the water of the level, from liquid.js
    this.shore = null;        // where the land is, for the water (shore.js)
    this.theme = THEMES.louka;
    this.layout = { w: 1, h: 1, halfW: 0.5, halfH: 0.5, cells: [] };
    this.goal = null;
    this.onSound = () => {};  // (name) => void, set by the game screen
    this.onFrame = () => {};  // called after every drawn frame
    this.autoRotate = false;
    this.shiftX = 0;          // moves the picture to the right by this many px
    this.envMaps = new Map(); // theme -> environment map
    this.frameWatch = new FrameWatch();
    this.onSlow = () => {};   // called when the game runs too slowly for the quality

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
    this.frame = this.frame.bind(this);
    this.last = 0;
    this.running = false;
    this.applyQuality();
  }

  // ───────────────────────────── setup ─────────────────────────────

  start() { if (!this.running) { this.running = true; this.last = 0; this.frameWatch.reset(); this.renderer.setAnimationLoop(this.frame); } }
  stop() { this.running = false; this.renderer.setAnimationLoop(null); }

  setRobotColor(color) { this.robot.setColor(color); }
  /** @param {number} seconds  time of one robot step */
  setSpeed(seconds) { this.stepTime = seconds; }

  /** The graphics quality now, 1..10. */
  get quality() { return detail.level; }

  /**
   * Changes the graphics quality. The level is built again at once, unless the
   * robot is moving: then the shapes change when the next level is built.
   * @param {number} level  1..10
   */
  setQuality(level) {
    const q = toQuality(level) ?? CLASSIC_QUALITY;
    if (q === detail.level) return;
    setDetail(q, this.renderer.capabilities.getMaxAnisotropy());
    this.applyQuality();
    this.reload();
  }

  // Builds the level again in the same state, without the intro. The camera stays.
  reload() {
    if (!this.world || this.anim.tweens.size || this.introAnim.tweens.size) return;
    const position = this.camera.position.clone(), target = this.controls.target.clone(), moved = this.userMovedCamera;
    this.load(this.world, { ...this.loadOptions, intro: false });
    if (!moved) return;
    this.camera.position.copy(position);
    this.controls.target.copy(target);
    this.userMovedCamera = true;
    this.controls.update();
  }

  /**
   * Makes the renderer and its canvas. The canvas smooths the edges itself only
   * without the effects: with them, the first buffer of the effects does it, and
   * a second smoothed buffer would only cost time and memory. This can be set only
   * when a renderer is made, so a change makes a new one. Everything that the old
   * renderer drew on the GPU is made again: the effects, the shadow map, the
   * environment maps and the land texture of the water.
   */
  makeRenderer(antialias) {
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias, alpha: true, powerPreference: 'high-performance' });
    } catch (error) {
      if (!this.renderer) throw error; // no WebGL at all: main.js tells the player
      console.warn('The renderer could not be made again, the old one stays.', error);
      return;
    }
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.className = 'scene-canvas';
    const old = this.renderer;
    this.renderer = renderer;
    this.canvas = renderer.domElement;
    this.antialias = antialias;
    if (!old) {
      this.container.appendChild(this.canvas);
      return;
    }
    // Free what the old renderer made, while it still works.
    old.setAnimationLoop(null);
    this.post?.dispose();
    this.post = null;
    const shadow = this.sun.shadow;
    if (shadow.map) { shadow.map.depthTexture?.dispose(); shadow.map.dispose(); shadow.map = null; }
    for (const target of this.envMaps.values()) target.dispose();
    this.envMaps.clear();
    this.shore?.dispose();
    this.shore = null;
    old.domElement.replaceWith(this.canvas);
    this.controls.disconnect();
    this.controls.connect(this.canvas);
    old.dispose();
    old.forceContextLoss();
    if (this.running) renderer.setAnimationLoop(this.frame);
    // During the intro the tiles are not in place: the next build makes it.
    if (!this.introAnim.tweens.size) this.buildShore();
  }

  applyQuality() {
    const q = detail;
    // The effects need a picture with light brighter than white (half float).
    const ext = this.renderer.extensions;
    const post = q.post && (ext.has('EXT_color_buffer_half_float') || ext.has('EXT_color_buffer_float'));
    if (this.antialias === post) this.makeRenderer(!post);
    const [min, max] = q.pixelRatio;
    this.renderer.setPixelRatio(Math.min(max, Math.max(min, window.devicePixelRatio || 1)));
    this.renderer.shadowMap.enabled = q.shadows;
    this.sun.castShadow = q.shadows;
    const shadow = this.sun.shadow;
    shadow.radius = q.shadowSoftness;
    if (shadow.mapSize.x !== q.shadowMap) {
      shadow.mapSize.set(q.shadowMap, q.shadowMap);
      if (shadow.map) { shadow.map.depthTexture?.dispose(); shadow.map.dispose(); shadow.map = null; }
    }
    if (post && !this.post) this.post = new PostEffects(this.renderer, this.scene, this.camera);
    if (!post && this.post) { this.post.dispose(); this.post = null; }
    this.post?.configure(q);
    // Without the bloom, brighter glows would only turn white.
    glowBoost.value = this.post ? q.glow : 1;
    rimStrength.value = q.rim;
    wind.strength.value = q.wind ? 1 : 0;
    this.applyLight();
    this.applyBackground();
    this.fitShadow();
    // The materials are compiled for one setup of lights and shadows.
    this.scene.traverse((o) => { for (const m of [o.material ?? []].flat()) m.needsUpdate = true; });
    this.frameWatch.reset();
    this.resize();
  }

  // The light from the sky. With envLight a part of it comes from an environment
  // map of the same colors: the light stays about the same, and smooth things
  // get soft reflections of the sky.
  applyLight() {
    const theme = this.theme;
    const share = detail.envLight ? ENV_SHARE : 0;
    this.hemi.color.set(theme.hemi.sky);
    this.hemi.groundColor.set(theme.hemi.ground);
    this.hemi.intensity = theme.hemi.intensity * (1 - share);
    this.scene.environment = share ? this.envMap(theme) : null;
    // An environment map gives PI times more light than a hemisphere light of the same color.
    this.scene.environmentIntensity = theme.hemi.intensity * share / Math.PI;
  }

  // The sky behind the scene: a CSS gradient behind the see-through canvas. The
  // effects need a picture without holes, so then the scene draws the gradient itself.
  applyBackground() {
    const [top, mid, low] = this.theme.sky;
    this.container.style.background = `linear-gradient(${top}, ${mid} 55%, ${low})`;
    if (!this.post) { this.scene.background = null; return; }
    this.skyTextures ??= new Map();
    let texture = this.skyTextures.get(this.theme);
    if (!texture) {
      const canvas = document.createElement('canvas');
      canvas.width = 4;
      canvas.height = 512;
      const c = canvas.getContext('2d');
      const g = c.createLinearGradient(0, 0, 0, 512);
      g.addColorStop(0, top);
      g.addColorStop(0.55, mid);
      g.addColorStop(1, low);
      c.fillStyle = g;
      c.fillRect(0, 0, 4, 512);
      texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      this.skyTextures.set(this.theme, texture);
    }
    this.scene.background = texture;
  }

  // An environment map with the colors of the sky light: the sky above, the ground below.
  envMap(theme) {
    let target = this.envMaps.get(theme);
    if (!target) {
      const geometry = new THREE.SphereGeometry(1, 64, 32);
      const pos = geometry.attributes.position;
      const sky = new THREE.Color(theme.hemi.sky), ground = new THREE.Color(theme.hemi.ground), c = new THREE.Color();
      const colors = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) c.copy(ground).lerp(sky, THREE.MathUtils.smoothstep(pos.getY(i), -0.15, 0.15)).toArray(colors, i * 3);
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
      const scene = new THREE.Scene();
      scene.add(new THREE.Mesh(geometry, material));
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      target = pmrem.fromScene(scene, 0.02);
      pmrem.dispose();
      geometry.dispose();
      material.dispose();
      this.envMaps.set(theme, target);
    }
    return target.texture;
  }

  // The shadow map covers the level and, at a higher quality, the scenery around it.
  fitShadow() {
    const reach = Math.max(this.layout.w, this.layout.h) / 2 + Math.max(1, detail.shadowReach);
    Object.assign(this.sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 80 });
    this.sun.shadow.camera.updateProjectionMatrix();
  }

  // The land texture of the water (shore.js), drawn by the current renderer.
  buildShore() {
    this.shore?.dispose();
    this.shore = null;
    if (!this.liquid?.waves) return;
    this.shore = buildShoreField(this.renderer, [this.staticGroup], Math.max(this.layout.halfW, this.layout.halfH) + 10, this.theme.liquid.level);
    this.liquid.setShore(this.shore);
  }

  // The robot is built once. A new quality needs a new robot.
  rebuildRobot() {
    const old = this.robot;
    this.robot = new RobotModel({ color: old.accent.color.getStyle() });
    this.robotDetail = detail.level;
    markGlow(this.robot.root);
    this.scene.remove(old.root);
    disposeTree(old.root);
    old.faceTexture.dispose();
    this.scene.add(this.robot.root);
  }

  px(x) { return x - (this.layout.w - 1) / 2; }
  pz(y) { return y - (this.layout.h - 1) / 2; }

  /**
   * Moves the whole picture sideways, so that the level is not hidden behind
   * a panel that covers a part of the view.
   * @param {number} px  shift to the right in CSS pixels
   */
  setShift(px) {
    this.shiftX = px;
    this.resize();
  }

  resize() {
    const w = Math.max(1, this.container.clientWidth), h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    if (this.shiftX) this.camera.setViewOffset(w, h, -this.shiftX, 0, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    this.post?.setSize(w, h, this.renderer.getPixelRatio());
    this.fx.setViewport(h * this.renderer.getPixelRatio(), CAMERA_FOV);
    if (this.world && !this.userMovedCamera) this.fitCamera();
  }

  /**
   * Builds a level.
   * @param {import('../game/world.js').World} world
   * @param {{themeId: string, seed?: string, goalKind?: string, intro?: boolean}} options
   */
  load(world, { themeId, seed = 'x', goalKind = 'portal', intro = true } = {}) {
    this.loadOptions = { themeId, seed, goalKind };
    this.runId++;
    this.frameWatch.reset();
    this.anim.clear();
    this.introAnim.clear();
    this.itemGroup.scale.setScalar(1);
    this.fx.clear();
    disposeTree(this.staticGroup);
    this.staticGroup.clear();
    this.updates = [];
    this.world = world;
    this.goalKind = goalKind;
    this.theme = THEMES[themeId] ?? THEMES.louka;
    const theme = this.theme;
    const cells = world.cells.filter(Boolean);
    this.layout = { w: world.w, h: world.h, halfW: world.w / 2, halfH: world.h / 2, cells: [] };
    this.layout.cells = cells.map((c) => [this.px(c.x), this.pz(c.y)]);

    this.applyBackground();
    this.applyLight();
    this.sun.color.set(theme.sun.color);
    this.sun.intensity = theme.sun.intensity;
    this.sun.position.set(...theme.sun.dir).normalize().multiplyScalar(30);
    this.sun.target.position.set(0, 0, 0);
    this.fitShadow();
    if (this.robotDetail !== detail.level) this.rebuildRobot();

    const radius = Math.hypot(world.w, world.h) / 2;
    let liquid = null;
    if (theme.liquid) {
      liquid = buildLiquid(theme, radius);
      this.staticGroup.add(liquid.mesh);
      this.updates.push(liquid.update);
      if (detail.shadows && detail.liquidShadows) this.staticGroup.add(buildLiquidShadows(theme, radius));
    }

    const rng = makeRng(hashString(seed));
    const start = world.start;
    this.introParts = [];
    for (const c of cells) {
      const cellGroup = new THREE.Group();
      cellGroup.position.set(this.px(c.x), 0, this.pz(c.y));
      if (!c.bridge) cellGroup.add(buildTile(theme, c.x, c.y).object);
      if (c.wall) cellGroup.add(buildWall(theme, hashString(`${seed}:${c.x}:${c.y}`)).object);
      // The foam around the tile is a part of the cell, so it appears together with the tile.
      // The water with waves makes its own foam.
      if (theme.liquid && !c.bridge && !liquid.waves) cellGroup.add(buildShore(theme).object);
      if (detail.extras && !c.bridge) {
        const open = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dy]) => !world.cell(c.x + dx, c.y + dy) || world.cell(c.x + dx, c.y + dy).bridge);
        const top = !c.wall && !c.gate && !c.color;
        const details = buildTileDetails(theme, `${seed}:${c.x}:${c.y}:details`, { top, open });
        if (details) cellGroup.add(details);
      }
      this.staticGroup.add(cellGroup);
      this.introParts.push({ object: cellGroup, delay: Math.hypot(c.x - start.x, c.y - start.y) * 0.035 });
    }

    const decor = buildDecor(theme, this.layout, rng, makeRng(hashString(`${seed}:extra`)));
    this.staticGroup.add(decor.object);
    this.updates.push(...decor.updates);

    // The water needs to know where the land is. Before the intro: it moves the tiles.
    this.liquid = liquid;
    this.buildShore();
    if (detail.life) {
      const life = buildLife(theme, this.layout, makeRng(hashString(`${seed}:life`)), { fx: this.fx, shore: this.shore, camera: this.camera });
      this.staticGroup.add(life.object);
      this.updates.push(life.update);
    }

    markGlow(this.staticGroup);
    this.userMovedCamera = false;
    this.buildItems();
    this.placeRobot();
    this.fitCamera();
    if (intro) this.playIntro();
  }

  // (Re)creates everything that can change during a run, from the state of this.world.
  buildItems() {
    disposeTree(this.itemGroup);
    this.itemGroup.clear();
    this.items.clear();
    this.itemUpdates = [];
    this.goal = null;
    const world = this.world;
    for (const c of world.cells) {
      if (!c) continue;
      const here = {};
      const add = (name, item) => {
        item.object.position.x += this.px(c.x);
        item.object.position.z += this.pz(c.y);
        this.itemGroup.add(item.object);
        if (item.update) this.itemUpdates.push(item.update);
        here[name] = item;
      };
      if (c.crystals > 0) add('crystals', buildCrystals(c.crystals));
      if (c.color) add('pad', buildColorPad(c.color));
      if (c.button) { add('button', buildButton()); here.button.setPressed(world.open); }
      if (c.gate) { add('gate', buildGate()); here.gate.setOpen(world.open ? 1 : 0); }
      if (c.bridge) { add('bridge', buildBridge(this.theme)); here.bridge.setOpen(world.open ? 1 : 0); }
      if (c.tele) add('teleport', buildTeleport(c.tele));
      if (c.goal) {
        add('goal', buildGoal(this.goalKind));
        this.goal = here.goal;
        this.goal.cell = c;
        this.goal.setLocked(!world.goalOpen());
      }
      this.items.set(`${c.x},${c.y}`, here);
    }
    markGlow(this.itemGroup);
  }

  itemsAt(x, y) { return this.items.get(`${x},${y}`) ?? {}; }

  placeRobot() {
    const r = this.world.robot;
    this.pose = { x: r.x, y: r.y, rot: -r.dir * Math.PI / 2, lift: 0, scale: 1 };
    this.robot.root.visible = true;
    this.robot.body.rotation.set(0, 0, 0);
    this.robot.body.position.set(0, 0, 0);
    this.robot.body.scale.set(1, 1, 1);
    this.robot.head.rotation.set(0, 0, 0);
    this.robot.armSwing = 0;
    this.robot.moodUntil = 0;
    this.robot.setFace('idle');
    this.applyPose();
  }

  applyPose() {
    const p = this.pose;
    this.robot.root.position.set(this.px(p.x), p.lift, this.pz(p.y));
    this.robot.root.rotation.y = p.rot;
    this.robot.root.scale.setScalar(p.scale);
    this.robot.arrow.visible = p.lift < 0.02 && p.scale > 0.9;
    // A soft dark spot on the floor under the robot. It fades when the robot jumps.
    const blob = this.robotBlob;
    blob.visible = detail.blob && Boolean(this.world?.cell(Math.round(p.x), Math.round(p.y))) && p.lift > -0.05;
    blob.position.set(this.px(p.x), 0.012, this.pz(p.y));
    blob.scale.setScalar(p.scale * (1 + Math.max(0, p.lift) * 0.4));
    blob.material.opacity = (detail.shadows ? 0.3 : 0.45) * Math.max(0, 1 - Math.max(0, p.lift) / 1.2);
  }

  /**
   * Puts the level back to the start of a run.
   * @param {import('../game/world.js').World} world  a fresh world of the same map
   */
  reset(world) {
    this.runId++;
    this.anim.clear();
    this.world = world;
    this.buildItems();
    this.placeRobot();
    this.fx.sparkle(this.px(world.robot.x), 0.5, this.pz(world.robot.y), '#ffffff', 8);
  }

  // Stops the animations of the current run at once.
  cancel() {
    this.runId++;
    this.anim.clear();
  }

  // Returns a function that tells if the run that was active at call time is still active.
  guard() {
    const id = this.runId;
    return () => id === this.runId;
  }

  // The level rises from below, then the things on it appear and the robot drops in.
  // It is one animation, so skipIntro() can jump to its end at any time.
  playIntro() {
    const parts = this.introParts;
    const maxDelay = Math.max(...parts.map((p) => p.delay), 0);
    const itemsAt = maxDelay + 0.2, robotAt = maxDelay + 0.3, total = robotAt + 0.5;
    const part01 = (now, from, length) => Math.min(1, Math.max(0, (now - from) / length));
    const id = this.runId;
    let landed = false;
    const draw = (t) => {
      const now = t * total;
      for (const part of parts) {
        const k = ease.outBack(part01(now, part.delay, 0.45));
        part.object.scale.y = Math.max(0.001, k);
        part.object.position.y = -0.8 * (1 - Math.min(1, k));
      }
      this.itemGroup.scale.setScalar(Math.max(0.001, ease.outBack(part01(now, itemsAt, 0.3))));
      if (id !== this.runId) return;
      const drop = part01(now, robotAt, 0.5);
      this.pose.lift = 5 * (1 - ease.outBounce(drop));
      this.applyPose();
      if (drop > 0.36 && !landed) {
        landed = true;
        this.fx.dust(this.px(this.pose.x), 0, this.pz(this.pose.y), '#ffffff', 8);
        this.onSound('land');
      }
    };
    draw(0);
    this.introAnim.play(total, draw, ease.linear);
  }

  // Ends the intro at once. Called when a run starts before the intro is over.
  skipIntro() { this.introAnim.finish(); }

  // ───────────────────────────── camera ─────────────────────────────

  fitCamera() {
    const { halfW, halfH } = this.layout;
    const top = this.goalKind === 'portal' ? 1.1 : 2.2;
    const target = new THREE.Vector3(0, 0.25, 0);
    const dir = new THREE.Vector3().setFromSphericalCoords(1, CAMERA_POLAR, CAMERA_AZIMUTH);
    const corners = [];
    for (const x of [-halfW - 0.3, halfW + 0.3]) for (const y of [-0.5, top]) for (const z of [-halfH - 0.3, halfH + 0.3]) corners.push(new THREE.Vector3(x, y, z));
    let distance = 14;
    const v = new THREE.Vector3();
    for (let i = 0; i < 8; i++) {
      this.camera.position.copy(target).addScaledVector(dir, distance);
      this.camera.lookAt(target);
      this.camera.updateMatrixWorld();
      let over = 0;
      for (const c of corners) {
        v.copy(c).project(this.camera);
        over = Math.max(over, Math.abs(v.x) / 0.88, Math.abs(v.y) / 0.8);
      }
      distance = Math.min(60, Math.max(6.5, distance * over));
    }
    this.camera.position.copy(target).addScaledVector(dir, distance);
    this.controls.target.copy(target);
    this.controls.minDistance = distance * 0.45;
    this.controls.maxDistance = distance * 1.7;
    this.controls.update();
  }

  resetCamera() {
    this.userMovedCamera = false;
    this.fitCamera();
  }

  /** Position of a point of the 3D world on the screen, in CSS pixels inside the container. */
  screenPos(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * this.container.clientWidth, y: (-v.y * 0.5 + 0.5) * this.container.clientHeight, visible: v.z < 1 };
  }
  robotScreenPos(height = 1.25) { return this.screenPos(this.px(this.pose.x), this.pose.lift + height, this.pz(this.pose.y)); }
  cellScreenPos(x, y, height = 0.5) { return this.screenPos(this.px(x), height, this.pz(y)); }

  // ───────────────────────────── frame loop ─────────────────────────────

  frame(ms) {
    const dt = this.last ? Math.min(0.05, (ms - this.last) / 1000) : 0.016;
    if (this.last && this.frameWatch.add(ms - this.last)) this.onSlow();
    this.last = ms;
    this.time += dt;
    const time = this.time;
    this.introAnim.update(dt);
    this.anim.update(dt);
    wind.time.value = time;
    for (const fn of this.updates) fn(time, dt);
    for (const fn of this.itemUpdates) fn(time);
    this.robot.update(time);
    if (this.goal && !this.goal.isLocked() && Math.random() < dt * 9) {
      this.fx.rise(this.px(this.goal.cell.x), 0.1, this.pz(this.goal.cell.y), ITEM_COLORS.goal, 1);
    }
    if (detail.life && Math.random() < dt * 2.5) this.twinkle();
    this.fx.weather(this.theme.ambient, dt, Math.max(this.layout.halfW, this.layout.halfH) + 4);
    this.fx.update(dt);

    this.camera.position.sub(this.shakeOffset);
    if (this.autoRotate) {
      const t = this.controls.target, p = this.camera.position;
      const a = dt * 0.12, dx = p.x - t.x, dz = p.z - t.z;
      p.x = t.x + dx * Math.cos(a) - dz * Math.sin(a);
      p.z = t.z + dx * Math.sin(a) + dz * Math.cos(a);
    }
    this.controls.update();
    if (this.shake > 0.001) {
      this.shakeOffset.set((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= Math.max(0, 1 - dt * 9);
    } else this.shakeOffset.set(0, 0, 0);
    this.camera.position.add(this.shakeOffset);

    if (!this.robot.root.visible) this.robotBlob.visible = false;
    this.draw(dt);
    this.onFrame();
  }

  // A tiny flash of light on a random crystal.
  twinkle() {
    const piles = [...this.items.values()].map((here) => here.crystals).filter((c) => c?.meshes.length);
    if (!piles.length) return;
    const pile = piles[Math.floor(Math.random() * piles.length)];
    const mesh = pile.meshes[Math.floor(Math.random() * pile.meshes.length)];
    const p = mesh.getWorldPosition(new THREE.Vector3());
    const s = mesh.scale.x * 0.25;
    this.fx.glow.emit({
      x: p.x + (Math.random() - 0.5) * s, y: p.y + (Math.random() - 0.3) * s * 1.5, z: p.z + (Math.random() - 0.5) * s,
      color: '#ffffff', size: 0.16, life: 0.45, fadeIn: 0.15, shrink: true,
    });
  }

  /** Draws one picture, with the effects when they are on. */
  draw(dt = 0.016) {
    if (this.post) this.post.render(dt);
    else this.renderer.render(this.scene, this.camera);
  }

  // ───────────────────────────── animations of commands ─────────────────────────────

  /**
   * Plays what one command did.
   * @param {object} result  result of World.act()
   */
  async play(result) {
    const T = this.stepTime;
    switch (result.kind) {
      case 'turn': return this.animTurn(result.delta, Math.max(0.1, T * 0.8));
      case 'move': await this.animMove(result.from, result.to, T); return this.playEffects(result.effects);
      case 'jump': await this.animJump(result.from, result.to, Math.max(0.3, T * 1.5)); return this.playEffects(result.effects);
      case 'pick': return this.animPick(result, Math.max(0.2, T));
      case 'nopick': return this.animNoPick();
      case 'bump': return this.animBump(result.from, result.at);
      case 'fall': return this.animFall(result.from, result.to, T);
      case 'jumpbump': return this.animJumpBump(result);
      case 'jumpfall': return this.animJumpFall(result.from, result.to, Math.max(0.3, T * 1.5));
      case 'dance': return this.animDance(Math.max(0.5, T * 1.6));
      default: return undefined;
    }
  }

  async animMove(from, to, T) {
    const alive = this.guard();
    const spin0 = this.robot.spin;
    this.onSound('step');
    await this.anim.play(T, (k) => {
      this.pose.x = lerp(from.x, to.x, k);
      this.pose.y = lerp(from.y, to.y, k);
      this.robot.spin = spin0 - k / 0.16;
      this.robot.body.rotation.x = -Math.sin(k * Math.PI) * 0.1;
      this.applyPose();
    }, ease.inOutQuad);
    if (!alive()) return;
    this.robot.body.rotation.x = 0;
  }

  async animTurn(delta, T) {
    const alive = this.guard();
    const from = this.pose.rot, to = from - delta * Math.PI / 2;
    this.robot.setFace('idle', -delta);
    this.onSound('turn');
    await this.anim.play(T, (k) => {
      this.pose.rot = lerp(from, to, k);
      this.robot.head.rotation.y = -delta * Math.sin(k * Math.PI) * 0.35;
      this.robot.body.rotation.z = delta * Math.sin(k * Math.PI) * 0.06;
      this.applyPose();
    }, ease.inOutCubic);
    if (!alive()) return;
    this.pose.rot = to;
    this.robot.head.rotation.y = 0;
    this.robot.body.rotation.z = 0;
    this.robot.setFace('idle');
    this.applyPose();
  }

  // The secret command "tancuj": a spin, two hops and a shower of sparks.
  async animDance(T) {
    const alive = this.guard();
    const rot0 = this.pose.rot;
    this.robot.setFace('happy');
    this.onSound('pick');
    this.fx.sparkle(this.px(this.pose.x), 0.9, this.pz(this.pose.y), this.robot.accent.color.getStyle(), 14);
    await this.anim.play(T, (k) => {
      this.pose.rot = rot0 + k * Math.PI * 2;
      this.pose.lift = Math.abs(Math.sin(k * Math.PI * 2)) * 0.28;
      this.robot.armSwing = -Math.abs(Math.sin(k * Math.PI * 4)) * 2.2;
      this.robot.body.rotation.z = Math.sin(k * Math.PI * 4) * 0.12;
      this.applyPose();
    }, ease.inOutQuad);
    if (!alive()) return;
    this.pose.rot = rot0;
    this.pose.lift = 0;
    this.robot.armSwing = 0;
    this.robot.body.rotation.z = 0;
    this.robot.flashFace('happy', 0.4, this.time);
    this.applyPose();
  }

  async animPick(result, T) {
    const alive = this.guard();
    const item = this.itemsAt(result.at.x, result.at.y).crystals;
    const mesh = item?.take();
    const cx = this.px(result.at.x), cz = this.pz(result.at.y);
    this.onSound('pick');
    this.robot.setFace('happy');
    if (mesh) {
      // Move the crystal out of its pile, so it can fly on its own.
      const wp = mesh.getWorldPosition(new THREE.Vector3());
      const s0 = mesh.scale.x;
      this.itemGroup.add(mesh);
      mesh.position.copy(wp);
      await this.anim.play(T, (k) => {
        mesh.position.set(lerp(wp.x, cx, k), lerp(wp.y, 1.2, ease.outQuad(k)), lerp(wp.z, cz, k));
        mesh.rotation.y += 0.5;
        mesh.scale.setScalar(s0 * (1 - k * 0.75));
        this.robot.body.position.y = Math.sin(k * Math.PI) * 0.1;
        this.robot.armSwing = -Math.sin(k * Math.PI) * 1.6;
      }, ease.inOutQuad);
      mesh.removeFromParent();
    }
    if (!alive()) return;
    this.robot.body.position.y = 0;
    this.robot.armSwing = 0;
    this.fx.sparkle(cx, 1.15, cz, ITEM_COLORS.crystal);
    this.robot.flashFace('happy', 0.5, this.time);
    if (result.all && this.goal?.isLocked()) await this.animUnlock();
  }

  async animUnlock() {
    const alive = this.guard();
    const g = this.goal;
    const gx = this.px(g.cell.x), gz = this.pz(g.cell.y);
    this.onSound('unlock');
    await this.anim.play(0.3, (k) => { g.lock.scale.setScalar(1 + k * 0.8); g.lock.position.y += 0.01; }, ease.outQuad);
    if (!alive()) return;
    g.lock.scale.setScalar(1);
    g.setLocked(false);
    this.fx.sparkle(gx, 0.7, gz, ITEM_COLORS.goal, 26);
  }

  async animNoPick() {
    const alive = this.guard();
    this.robot.setFace('sad');
    this.onSound('nope');
    await this.anim.play(0.7, (k) => {
      this.robot.body.rotation.x = -Math.sin(Math.min(1, k * 3) * Math.PI / 2) * 0.22 * (1 - Math.max(0, k - 0.8) * 5);
      this.robot.head.rotation.y = Math.sin(k * Math.PI * 4) * 0.4;
    }, ease.linear);
    if (!alive()) return;
    this.robot.body.rotation.x = 0;
    this.robot.head.rotation.y = 0;
  }

  async animBump(from, at) {
    const alive = this.guard();
    const dx = at.x - from.x, dy = at.y - from.y;
    await this.anim.play(0.14, (k) => {
      this.pose.x = from.x + dx * 0.3 * k;
      this.pose.y = from.y + dy * 0.3 * k;
      this.applyPose();
    }, ease.inQuad);
    if (!alive()) return;
    this.onSound('bump');
    this.robot.setFace('dizzy');
    this.shake = 0.12;
    this.fx.stars(this.px(from.x + dx * 0.5), 0.8, this.pz(from.y + dy * 0.5));
    await this.anim.play(0.45, (k) => {
      this.pose.x = from.x + dx * 0.3 * (1 - k);
      this.pose.y = from.y + dy * 0.3 * (1 - k);
      this.robot.body.rotation.x = Math.sin(k * Math.PI * 3) * 0.16 * (1 - k);
      this.robot.head.rotation.z = Math.sin(k * Math.PI * 5) * 0.15 * (1 - k);
      this.applyPose();
    }, ease.outQuad);
    if (!alive()) return;
    this.robot.body.rotation.x = 0;
    this.robot.head.rotation.z = 0;
  }

  async animFall(from, to, T) {
    const alive = this.guard();
    this.onSound('step');
    await this.anim.play(Math.max(0.12, T * 0.6), (k) => {
      this.pose.x = lerp(from.x, to.x, k);
      this.pose.y = lerp(from.y, to.y, k);
      this.applyPose();
    }, ease.inQuad);
    if (!alive()) return;
    await this.animDrop();
  }

  // The robot is above nothing. It falls into the liquid, or floats away in space.
  async animDrop() {
    const alive = this.guard();
    this.robot.setFace('wow');
    const x = this.px(this.pose.x), z = this.pz(this.pose.y);
    const lift0 = this.pose.lift;
    if (!this.theme.liquid) {
      this.onSound('drift');
      const rot0 = this.pose.rot;
      await this.anim.play(1.5, (k) => {
        this.pose.lift = lift0 - k * 3.2;
        this.pose.rot = rot0 + k * 5;
        this.pose.scale = 1 - k * 0.85;
        this.robot.body.rotation.x = k * 4;
        this.applyPose();
      }, ease.inQuad);
      if (!alive()) return;
      this.robot.root.visible = false;
      return;
    }
    const level = this.theme.liquid.level;
    let splashed = false;
    this.onSound('fall');
    await this.anim.play(0.55, (k) => {
      this.pose.lift = lift0 - k * (lift0 + 1.5);
      this.robot.body.rotation.x = -k * 1.3;
      this.applyPose();
      if (!splashed && this.pose.lift < level - 0.25) {
        splashed = true;
        this.fx.splash(x, level, z, this.theme.splash, this.theme.decor === 'sopka');
        this.onSound('splash');
        this.shake = 0.06;
      }
    }, ease.inQuad);
    if (!alive()) return;
    this.robot.root.visible = false;
  }

  // A jump from one cell to another, along an arc.
  async animArc(from, to, T, height = 0.8, reach = 1) {
    const alive = this.guard();
    this.onSound('jump');
    await this.anim.play(0.09, (k) => { this.robot.body.scale.y = 1 - k * 0.2; }, ease.outQuad);
    if (!alive()) return;
    let jets = 0;
    await this.anim.play(T, (k) => {
      const m = k * reach;
      this.pose.x = lerp(from.x, to.x, m);
      this.pose.y = lerp(from.y, to.y, m);
      this.pose.lift = 4 * height * k * (1 - k) * (reach < 1 ? 1 + (1 - reach) : 1);
      this.robot.body.scale.y = 0.8 + Math.sin(k * Math.PI) * 0.32;
      this.robot.armSwing = -Math.sin(k * Math.PI) * 1.1;
      this.applyPose();
      if (k < 0.55 && ++jets % 2 === 0) this.fx.jet(this.px(this.pose.x), this.pose.lift + 0.1, this.pz(this.pose.y));
    }, ease.linear);
    if (!alive()) return;
    this.robot.armSwing = 0;
  }

  async animLand() {
    const alive = this.guard();
    this.pose.lift = 0;
    this.applyPose();
    this.onSound('land');
    this.fx.dust(this.px(this.pose.x), 0, this.pz(this.pose.y), '#ffffff', 7);
    await this.anim.play(0.22, (k) => { this.robot.body.scale.y = lerp(0.78, 1, k); }, ease.outElastic);
    if (!alive()) return;
    this.robot.body.scale.y = 1;
  }

  async animJump(from, to, T) {
    const alive = this.guard();
    await this.animArc(from, to, T);
    if (!alive()) return;
    await this.animLand();
  }

  async animJumpFall(from, to, T) {
    const alive = this.guard();
    await this.animArc(from, to, T, 0.8, 1);
    if (!alive()) return;
    this.robot.body.scale.y = 1;
    await this.animDrop();
  }

  // A jump that ends at a wall or a closed gate. The robot bounces back.
  async animJumpBump(result) {
    const alive = this.guard();
    const { from, at } = result;
    const dx = Math.sign(at.x - from.x), dy = Math.sign(at.y - from.y);
    const far = result.mid ? 0.3 : 1.3; // how far the robot gets before it hits
    const hit = { x: from.x + dx * far, y: from.y + dy * far };
    this.onSound('jump');
    await this.anim.play(result.mid ? 0.16 : 0.3, (k) => {
      this.pose.x = lerp(from.x, hit.x, k);
      this.pose.y = lerp(from.y, hit.y, k);
      this.pose.lift = Math.sin(k * Math.PI * 0.6) * 0.6;
      this.applyPose();
    }, ease.linear);
    if (!alive()) return;
    this.onSound('bump');
    this.robot.setFace('dizzy');
    this.shake = 0.14;
    this.fx.stars(this.px(hit.x + dx * 0.25), 0.9, this.pz(hit.y + dy * 0.25));
    const lift0 = this.pose.lift;
    await this.anim.play(0.45, (k) => {
      this.pose.x = lerp(hit.x, from.x, k);
      this.pose.y = lerp(hit.y, from.y, k);
      this.pose.lift = lift0 * (1 - k) + Math.sin(k * Math.PI) * 0.25;
      this.robot.body.rotation.x = Math.sin(k * Math.PI) * 0.5;
      this.applyPose();
    }, ease.outQuad);
    if (!alive()) return;
    this.robot.body.rotation.x = 0;
    await this.animLand();
  }

  // ───────────────────────────── things that react to the robot ─────────────────────────────

  async playEffects(effects = []) {
    const alive = this.guard();
    for (const e of effects) {
      if (!alive()) return;
      if (e.kind === 'button') await this.animButton(e);
      else if (e.kind === 'teleport') await this.animTeleport(e);
      else if (e.kind === 'locked') await this.animLocked();
    }
  }

  async animButton(effect) {
    const alive = this.guard();
    this.itemsAt(effect.at.x, effect.at.y).button?.setPressed(true);
    this.onSound('button');
    await this.anim.wait(0.15);
    if (!alive()) return;
    this.onSound('open');
    const targets = effect.targets.map((t) => this.itemsAt(t.x, t.y)[t.type]).filter(Boolean);
    for (const t of effect.targets) this.fx.sparkle(this.px(t.x), 0.3, this.pz(t.y), '#ffffff', 10);
    await this.anim.play(0.6, (k) => { for (const t of targets) t.setOpen(k); }, ease.outCubic);
    if (!alive()) return;
    for (const t of targets) t.setOpen(1);
  }

  async animTeleport(effect) {
    const alive = this.guard();
    const color = this.itemsAt(effect.from.x, effect.from.y).teleport?.color ?? '#c77dff';
    const rot0 = this.pose.rot;
    this.onSound('teleport');
    this.fx.sparkle(this.px(effect.from.x), 0.5, this.pz(effect.from.y), color, 18);
    await this.anim.play(0.3, (k) => {
      this.pose.scale = 1 - k * 0.97;
      this.pose.rot = rot0 + k * Math.PI * 2;
      this.pose.lift = k * 0.5;
      this.applyPose();
    }, ease.inQuad);
    if (!alive()) return;
    this.pose.x = effect.to.x;
    this.pose.y = effect.to.y;
    this.fx.sparkle(this.px(effect.to.x), 0.5, this.pz(effect.to.y), color, 18);
    await this.anim.play(0.32, (k) => {
      this.pose.scale = 0.03 + k * 0.97;
      this.pose.rot = rot0 + (1 - k) * Math.PI * 2;
      this.pose.lift = (1 - k) * 0.5;
      this.applyPose();
    }, ease.outBack);
    if (!alive()) return;
    this.pose.scale = 1;
    this.pose.rot = rot0;
    this.pose.lift = 0;
    this.applyPose();
  }

  // The robot stands on a closed goal.
  async animLocked() {
    const alive = this.guard();
    const g = this.goal;
    this.onSound('locked');
    this.robot.flashFace('sad', 0.7, this.time);
    await this.anim.play(0.5, (k) => {
      if (g) g.lock.rotation.z = Math.sin(k * Math.PI * 6) * 0.35 * (1 - k);
      this.robot.head.rotation.y = Math.sin(k * Math.PI * 4) * 0.35 * (1 - k);
    }, ease.linear);
    if (!alive()) return;
    if (g) g.lock.rotation.z = 0;
    this.robot.head.rotation.y = 0;
  }

  /**
   * The robot reached the goal. The portal or the ship takes it away.
   * @param {boolean} final  true for the last map of the level: more confetti
   */
  async win(final = true) {
    const alive = this.guard();
    const g = this.goal;
    const x = this.px(this.pose.x), z = this.pz(this.pose.y);
    this.robot.setFace('happy');
    this.onSound('win');
    await this.anim.play(0.35, (k) => {
      this.pose.lift = Math.sin(k * Math.PI) * 0.3;
      this.robot.armSwing = -Math.sin(k * Math.PI) * 2.4;
      this.applyPose();
    }, ease.linear);
    if (!alive()) return;
    this.robot.armSwing = -2.4;
    const ship = g?.ship ?? null;
    const topY = ship ? ship.position.y - 0.25 : 1.9;
    const rot0 = this.pose.rot;
    g?.setPower(2.2);
    if (final) this.fx.confetti(x, 0.4, z);
    await this.anim.play(0.9, (k) => {
      this.pose.lift = k * topY;
      this.pose.rot = rot0 + k * Math.PI * 3;
      this.pose.scale = 1 - k * 0.9;
      this.applyPose();
      this.fx.rise(x, this.pose.lift, z, ITEM_COLORS.goal, 1, 0.2);
    }, ease.inQuad);
    if (!alive()) return;
    this.robot.root.visible = false;
    this.robot.armSwing = 0;
    this.fx.sparkle(x, topY, z, ITEM_COLORS.goal, 30);
    g?.setPower(1);
    if (ship && final) {
      ship.userData.launched = true;
      const y0 = ship.position.y;
      this.onSound('launch');
      this.shake = 0.1;
      await this.anim.play(1.7, (k) => {
        ship.position.y = y0 + k * k * 16;
        ship.position.x = Math.sin(k * 40) * 0.015 * (1 - k);
        if (g.kind === 'station') ship.rotation.y += 0.25;
        else this.fx.exhaust(x, ship.position.y - 0.5, z);
        this.shake = Math.max(this.shake, 0.05 * (1 - k));
      }, ease.linear);
      if (!alive()) return;
      this.fx.confetti(x, 1, z, 120);
    }
    await this.anim.wait(final ? 0.5 : 0.15);
  }

  dispose() {
    this.stop();
    this.resizeObserver.disconnect();
    this.post?.dispose();
    this.shore?.dispose();
    disposeTree(this.scene);
    this.renderer.dispose();
    this.canvas.remove();
  }
}

// Unit vector of a direction (0 north, 1 east, 2 south, 3 west) on the map.
export function dirVector(dir) { return DIRS[dir]; }
