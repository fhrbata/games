// Life around the level, at quality 6 and more: butterflies, birds high above
// (their shadows move over the level), fish that jump out of the water, bursts
// of lava, a tumbleweed, a flying saucer and shooting stars.

import * as THREE from 'three';
import { TAU, mergeParts } from './util.js';
import { detail, seg } from './quality.js';
import { twigBall } from './smooth.js';

const solid = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });

function part(parent, geometry, material, { cast = true, position = null, rotation = null, scale = null } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = cast;
  if (position) mesh.position.set(...position);
  if (rotation) mesh.rotation.set(...rotation);
  if (scale) mesh.scale.set(...scale);
  parent.add(mesh);
  return mesh;
}

// A flat shape lying on the ground plane. Shape x = world x, shape y = forward (world -z).
function flatShape(draw, curve = 8) {
  const shape = new THREE.Shape();
  draw(shape);
  const g = new THREE.ShapeGeometry(shape, curve);
  g.rotateX(-Math.PI / 2);
  return g;
}

// Two wings that flap: the right one is the shape, the left one its mirror.
function wings(parent, geometry, material) {
  const right = new THREE.Group(), left = new THREE.Group();
  part(right, geometry, material);
  part(left, geometry, material, { scale: [-1, 1, 1] });
  parent.add(right, left);
  return (angle) => { right.rotation.z = angle; left.rotation.z = -angle; };
}

// Turns an object to look along (dx, dz). Forward is -z.
function heading(dx, dz) { return Math.atan2(-dx, -dz); }

// ───────────────────────────── butterflies ─────────────────────────────

const BUTTERFLY_COLORS = ['#ff9f1c', '#ffd23f', '#4cc9f0', '#ff70a6', '#b388ff'];

function butterflies(ctx, count) {
  const { group, rng, layout } = ctx;
  const wing = flatShape((s) => {
    s.moveTo(0, 0.004);
    s.bezierCurveTo(0.02, 0.075, 0.11, 0.08, 0.105, 0.03);
    s.bezierCurveTo(0.1, 0.0, 0.06, -0.008, 0.03, -0.004);
    s.bezierCurveTo(0.075, -0.03, 0.065, -0.08, 0.025, -0.065);
    s.bezierCurveTo(0.01, -0.05, 0.0, -0.02, 0, -0.004);
  });
  const bodyMat = solid('#3a2a1e');
  const list = [];
  for (let i = 0; i < count; i++) {
    const color = BUTTERFLY_COLORS[i % BUTTERFLY_COLORS.length];
    const root = new THREE.Group();
    root.rotation.order = 'YXZ';
    part(root, new THREE.CapsuleGeometry(0.009, 0.06, seg(2), seg(6)), bodyMat, { rotation: [Math.PI / 2, 0, 0] });
    const flap = wings(root, wing, solid(color, { side: THREE.DoubleSide, emissive: color, emissiveIntensity: 0.3, roughness: 0.8 }));
    root.scale.setScalar(1.3);
    group.add(root);
    list.push({
      root, flap,
      home: [rng.range(-layout.halfW, layout.halfW), rng.range(-layout.halfH, layout.halfH)],
      phase: rng.range(0, TAU), speed: rng.range(0.8, 1.2), height: rng.range(0.4, 0.8),
    });
  }
  const at = (b, t) => {
    const s = t * b.speed + b.phase;
    return [
      b.home[0] + Math.sin(s * 0.37) * 1.7 + Math.sin(s * 0.93 + 1.3) * 0.6,
      b.height + Math.sin(s * 1.3) * 0.18 + Math.sin(s * 3.1) * 0.05,
      b.home[1] + Math.cos(s * 0.29) * 1.5 + Math.sin(s * 0.81 + 2.1) * 0.5,
    ];
  };
  return (time) => {
    for (const b of list) {
      const [x, y, z] = at(b, time), [nx, , nz] = at(b, time + 0.05);
      b.root.position.set(x, y, z);
      b.root.rotation.y = heading(nx - x, nz - z);
      const beat = Math.sin(time * 24 + b.phase);
      b.flap(0.35 + beat * 0.85);
      b.root.position.y += beat * 0.012;
    }
  };
}

// ───────────────────────────── birds ─────────────────────────────

function birds(ctx, count, { body, wing, beak }) {
  const { group, rng, layout } = ctx;
  const wingGeo = flatShape((s) => {
    s.moveTo(0, 0.05);
    s.quadraticCurveTo(0.22, 0.07, 0.44, -0.03);
    s.quadraticCurveTo(0.2, -0.02, 0, -0.07);
  });
  const tailGeo = flatShape((s) => { s.moveTo(0, -0.1); s.lineTo(0.06, -0.2); s.lineTo(-0.06, -0.2); s.lineTo(0, -0.1); });
  const bodyMat = solid(body), wingMat = solid(wing, { side: THREE.DoubleSide }), beakMat = solid(beak);
  const reach = Math.max(layout.halfW, layout.halfH);
  const dir = rng.chance(0.5) ? 1 : -1;
  const list = [];
  for (let i = 0; i < count; i++) {
    const root = new THREE.Group();
    root.rotation.order = 'YXZ';
    part(root, new THREE.SphereGeometry(0.07, seg(10), seg(8)), bodyMat, { scale: [0.75, 0.6, 1.9] });
    part(root, new THREE.SphereGeometry(0.048, seg(8), seg(6)), bodyMat, { position: [0, 0.035, -0.14] });
    part(root, new THREE.ConeGeometry(0.016, 0.06, detail.smooth ? 12 : 4), beakMat, { position: [0, 0.03, -0.2], rotation: [-Math.PI / 2, 0, 0] });
    part(root, tailGeo, wingMat);
    const flap = wings(root, wingGeo, wingMat);
    root.scale.setScalar(0.6);
    group.add(root);
    // High above, mostly around the level: they do not hide it, but their shadows cross it.
    list.push({
      root, flap,
      radius: reach + rng.range(2, 4), height: rng.range(4.2, 5),
      speed: rng.range(0.22, 0.3) * dir, phase: (i / count) * TAU + rng.range(-0.4, 0.4),
      center: [rng.range(-1, 1), rng.range(-1, 1)], beat: rng.range(0, TAU),
    });
  }
  return (time) => {
    for (const b of list) {
      const a = time * b.speed + b.phase;
      const x = b.center[0] + Math.cos(a) * b.radius, z = b.center[1] + Math.sin(a) * b.radius;
      b.root.position.set(x, b.height + Math.sin(time * 0.6 + b.beat) * 0.15, z);
      // Along the circle, leaning into the turn.
      b.root.rotation.y = heading(-Math.sin(a) * b.speed, Math.cos(a) * b.speed);
      b.root.rotation.z = Math.sign(b.speed) * 0.3;
      // Flaps for a while, then glides.
      const cycle = (time * 0.25 + b.beat) % 1;
      b.flap(cycle < 0.4 ? Math.sin(time * 9 + b.beat) * 0.55 : 0.06);
    }
  };
}

// ───────────────────────────── jumps out of the liquid ─────────────────────────────

// Rings that grow on the surface and fade.
function ripples(ctx, color, count = 5) {
  const { group, level } = ctx;
  const material = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, toneMapped: false });
  const geometry = new THREE.RingGeometry(0.07, 0.1, seg(24));
  const list = [];
  for (let i = 0; i < count; i++) {
    const ring = part(group, geometry, material.clone(), { cast: false, rotation: [-Math.PI / 2, 0, 0] });
    ring.visible = false;
    ring.renderOrder = 1;
    list.push({ ring, age: 1 });
  }
  let next = 0;
  return {
    start(x, z) {
      const r = list[next++ % count];
      r.age = 0;
      r.ring.position.set(x, level + 0.015, z);
      r.ring.visible = true;
    },
    update(dt) {
      for (const r of list) {
        if (!r.ring.visible) continue;
        r.age += dt / 1.3;
        if (r.age >= 1) { r.ring.visible = false; continue; }
        r.ring.scale.setScalar(1 + r.age * 5);
        r.ring.material.opacity = 0.75 * (1 - r.age);
      }
    },
  };
}

// A free spot on the liquid, far from the land, or null.
function waterSpot(ctx) {
  const { rng, layout, shore } = ctx;
  for (let i = 0; i < 40; i++) {
    const x = rng.range(-layout.halfW - 4, layout.halfW + 4), z = rng.range(-layout.halfH - 4, layout.halfH + 3);
    if (shore ? shore.landAt(x, z) < 0.02 : !layout.cells.some(([cx, cz]) => Math.hypot(cx - x, cz - z) < 1.6)) return [x, z];
  }
  return null;
}

function fish(ctx, colors) {
  const { group, rng, level, fx, theme } = ctx;
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  const color = rng.pick(colors);
  part(root, new THREE.SphereGeometry(0.07, seg(12), seg(8)), solid(color, { roughness: 0.3, metalness: 0.25 }), { scale: [0.55, 0.85, 1.7] });
  const finMat = solid(color, { side: THREE.DoubleSide, roughness: 0.4 });
  const tail = new THREE.Group();
  tail.position.z = 0.1;
  const tailGeo = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(-0.09, 0.06), new THREE.Vector2(-0.07, 0), new THREE.Vector2(-0.09, -0.06)]));
  tailGeo.rotateY(Math.PI / 2);
  part(tail, tailGeo, finMat);
  root.add(tail);
  part(root, new THREE.SphereGeometry(0.012, seg(6), seg(4)), solid('#111111'), { position: [0.034, 0.02, -0.07] });
  part(root, new THREE.SphereGeometry(0.012, seg(6), seg(4)), solid('#111111'), { position: [-0.034, 0.02, -0.07] });
  root.visible = false;
  group.add(root);
  const rings = ripples(ctx, '#ffffff');
  let jump = null, wait = rng.range(1, 3);
  const splash = (x, z) => {
    rings.start(x, z);
    for (let i = 0; i < 12; i++) {
      const a = rng.range(0, TAU), s = rng.range(0.2, 0.8);
      fx.solid.emit({ x, y: level + 0.02, z, vx: Math.cos(a) * s, vy: rng.range(1.2, 2.6), vz: Math.sin(a) * s, color: rng.pick(theme.splash), size: rng.range(0.05, 0.1), life: rng.range(0.4, 0.7), gravity: 9 });
    }
  };
  return (time, dt) => {
    rings.update(dt);
    if (!jump) {
      wait -= dt;
      if (wait > 0) return;
      const spot = waterSpot(ctx);
      wait = rng.range(2.5, 6);
      if (!spot) return;
      const a = rng.range(0, TAU);
      jump = { x: spot[0], z: spot[1], dx: Math.cos(a), dz: Math.sin(a), k: 0, length: rng.range(0.6, 0.9), height: rng.range(0.35, 0.55) };
      root.visible = true;
      splash(jump.x - jump.dx * jump.length / 2, jump.z - jump.dz * jump.length / 2);
    }
    jump.k += dt / 0.8;
    if (jump.k >= 1) {
      splash(jump.x + jump.dx * jump.length / 2, jump.z + jump.dz * jump.length / 2);
      root.visible = false;
      jump = null;
      return;
    }
    const { k } = jump, s = (k - 0.5) * jump.length;
    root.position.set(jump.x + jump.dx * s, level - 0.05 + Math.sin(Math.PI * k) * jump.height, jump.z + jump.dz * s);
    root.rotation.y = heading(jump.dx, jump.dz);
    root.rotation.x = Math.atan2(Math.PI * jump.height * Math.cos(Math.PI * k), jump.length);
    tail.rotation.y = Math.sin(time * 30) * 0.5;
  };
}

function lavaBursts(ctx) {
  const { group, rng, level, fx } = ctx;
  const material = new THREE.MeshBasicMaterial({ color: '#ffb347', toneMapped: false });
  const bubble = part(group, new THREE.SphereGeometry(0.1, seg(14), seg(10)), material, { cast: false });
  bubble.visible = false;
  const rings = ripples(ctx, '#ffd36b');
  let burst = null, wait = rng.range(0.5, 2);
  return (time, dt) => {
    rings.update(dt);
    if (!burst) {
      wait -= dt;
      if (wait > 0) return;
      wait = rng.range(1.2, 3.2);
      const spot = waterSpot(ctx);
      if (!spot) return;
      burst = { x: spot[0], z: spot[1], k: 0 };
      bubble.visible = true;
    }
    burst.k += dt / 0.7;
    const r = Math.min(1, burst.k) * rng.range(0.95, 1.05);
    bubble.position.set(burst.x, level - 0.04 + r * 0.06, burst.z);
    bubble.scale.set(r * 1.2, r, r * 1.2);
    if (burst.k < 1) return;
    bubble.visible = false;
    rings.start(burst.x, burst.z);
    for (let i = 0; i < 22; i++) {
      const a = rng.range(0, TAU), s = rng.range(0.2, 0.9);
      fx.glow.emit({ x: burst.x, y: level + 0.05, z: burst.z, vx: Math.cos(a) * s, vy: rng.range(1.8, 3.6), vz: Math.sin(a) * s, color: rng.pick(['#ffe36b', '#ffb347', '#ff7a1f', '#ffffff']), size: rng.range(0.07, 0.15), life: rng.range(0.6, 1.1), gravity: 6 });
    }
    burst = null;
  };
}

// ───────────────────────────── desert ─────────────────────────────

function tumbleweed(ctx) {
  const { group, rng, layout, level, fx } = ctx;
  const root = new THREE.Group();
  if (detail.smooth) {
    // Real curved twigs instead of the lines of a wire ball.
    part(root, mergeParts(twigBall(0.24, 51, ['#a87b45', '#8f6634', '#c09358'])), solid('#ffffff', { vertexColors: true, roughness: 1 }));
  } else {
    const twigs = solid('#a87b45', { wireframe: true, roughness: 1 });
    part(root, new THREE.IcosahedronGeometry(0.24, 1), twigs);
    part(root, new THREE.IcosahedronGeometry(0.17, 1), twigs, { rotation: [0.6, 0.3, 0.9] });
    part(root, new THREE.IcosahedronGeometry(0.1, 0), twigs, { rotation: [0.2, 1.1, 0.4] });
  }
  root.visible = false;
  group.add(root);
  let roll = null, wait = rng.range(2, 5);
  return (time, dt) => {
    if (!roll) {
      wait -= dt;
      if (wait > 0) return;
      wait = rng.range(5, 10);
      const side = rng.chance(0.5) ? 1 : -1, reach = layout.halfW + 6;
      roll = { z: side * (layout.halfH + rng.range(1.4, 2.6)), from: -reach * side, to: reach * side, k: 0, bounced: 0 };
      root.visible = true;
    }
    roll.k += dt / 7;
    if (roll.k >= 1) { root.visible = false; roll = null; return; }
    const x = roll.from + (roll.to - roll.from) * roll.k, travelled = Math.abs(x - roll.from);
    const hop = Math.abs(Math.sin(travelled * 1.6));
    root.position.set(x, level + 0.24 + hop * 0.3, roll.z + Math.sin(travelled * 0.7) * 0.4);
    root.rotation.z = -Math.sign(roll.to - roll.from) * travelled / 0.24;
    const bounce = Math.floor(travelled * 1.6 / Math.PI);
    if (bounce > roll.bounced) {
      roll.bounced = bounce;
      fx.dust(root.position.x, level, root.position.z, '#e9c88f', 4);
    }
  };
}

// ───────────────────────────── space ─────────────────────────────

function saucer(ctx) {
  const { group, rng, layout } = ctx;
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  const metal = solid('#c9d2e6', { metalness: 0.6, roughness: 0.25 });
  part(root, new THREE.SphereGeometry(0.36, seg(28), seg(12)), metal, { scale: [1, 0.26, 1] });
  part(root, new THREE.TorusGeometry(0.34, 0.035, seg(8), seg(36)), solid('#8a94b0', { metalness: 0.7, roughness: 0.3 }), { rotation: [Math.PI / 2, 0, 0] });
  part(root, new THREE.SphereGeometry(0.16, seg(18), seg(10), 0, TAU, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#8ff0ff', emissive: '#3fc9ff', emissiveIntensity: 0.35, roughness: 0.1, metalness: 0.1 }), { position: [0, 0.06, 0] });
  const colors = ['#ff4d6d', '#ffd23d', '#3ddc6e', '#3d8bff'];
  const lights = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const light = part(root, new THREE.SphereGeometry(0.03, seg(8), seg(6)), new THREE.MeshBasicMaterial({ color: colors[i % 4], toneMapped: false }), { cast: false, position: [Math.cos(a) * 0.36, -0.01, Math.sin(a) * 0.36] });
    lights.push(light);
  }
  const beam = part(root, new THREE.ConeGeometry(0.3, 1.6, seg(24), 1, true),
    new THREE.MeshBasicMaterial({ color: '#7fe8ff', transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), { cast: false, position: [0, -0.82, 0] });
  group.add(root);
  const w = layout.halfW + 2.5, h = layout.halfH + 2, phase = rng.range(0, TAU);
  return (time) => {
    const t = time + phase;
    const x = Math.sin(t * 0.13) * w, z = Math.sin(t * 0.21 + 1) * h;
    const nx = Math.sin((t + 0.1) * 0.13) * w, nz = Math.sin((t + 0.1) * 0.21 + 1) * h;
    root.position.set(x, 2.1 + Math.sin(t * 0.7) * 0.2, z);
    root.rotation.y = t * 0.8;
    root.rotation.x = (nz - z) * 0.6;
    root.rotation.z = -(nx - x) * 0.6;
    lights.forEach((light, i) => { light.visible = ((Math.floor(t * 6) + i) % 4) !== 0; });
    beam.material.opacity = Math.max(0, Math.sin(t * 0.5)) ** 4 * 0.22;
  };
}

function shootingStars(ctx) {
  const { group, rng, camera } = ctx;
  // A thin line, bright at the head, clear at the tail. Its length is 1 along y.
  const geometry = new THREE.CylinderGeometry(0.06, 0.0, 1, 6, 1, true);
  const pos = geometry.attributes.position;
  const colors = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) colors.set([1, 1, 1, pos.getY(i) + 0.5], i * 4);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 4));
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const list = [];
  for (let i = 0; i < 3; i++) {
    const mesh = part(group, geometry, material, { cast: false });
    mesh.visible = false;
    list.push({ mesh, age: 1, velocity: new THREE.Vector3() });
  }
  const up = new THREE.Vector3(0, 1, 0), forward = new THREE.Vector3(), side = new THREE.Vector3(), lift = new THREE.Vector3();
  let wait = rng.range(1, 3);
  return (time, dt) => {
    wait -= dt;
    if (wait <= 0) {
      wait = rng.range(1.5, 4);
      const star = list.find((s) => s.age >= 1);
      if (star) {
        // Far behind the level, where the camera looks.
        camera.getWorldDirection(forward);
        side.crossVectors(forward, up).normalize();
        lift.crossVectors(side, forward).normalize();
        star.mesh.position.copy(camera.position).addScaledVector(forward, rng.range(32, 42))
          .addScaledVector(side, rng.range(-14, 14)).addScaledVector(lift, rng.range(-4, 8));
        star.velocity.copy(side).multiplyScalar(rng.chance(0.5) ? 1 : -1).addScaledVector(lift, rng.range(-0.7, -0.2)).normalize().multiplyScalar(rng.range(16, 22));
        star.mesh.quaternion.setFromUnitVectors(up, star.velocity.clone().normalize());
        star.age = 0;
        star.mesh.visible = true;
      }
    }
    for (const s of list) {
      if (!s.mesh.visible) continue;
      s.age += dt / 0.8;
      if (s.age >= 1) { s.mesh.visible = false; continue; }
      s.mesh.position.addScaledVector(s.velocity, dt);
      s.mesh.scale.set(1, 3.5 * Math.sin(Math.PI * s.age) + 0.01, 1);
    }
  };
}

// ───────────────────────────── worlds ─────────────────────────────

const WORLDS = {
  louka(ctx) {
    return [
      butterflies(ctx, 5),
      birds(ctx, 3, { body: '#f4f6f8', wing: '#e4e9ee', beak: '#ffb347' }),
      fish(ctx, ['#ff8a3d', '#ffb347', '#e9eef2']),
    ];
  },
  poust(ctx) {
    return [birds(ctx, 2, { body: '#5a3b25', wing: '#3e2a1c', beak: '#e8c27a' }), tumbleweed(ctx)];
  },
  led(ctx) {
    return [birds(ctx, 3, { body: '#f7f9fb', wing: '#dfe7ee', beak: '#ffb347' }), fish(ctx, ['#c9d6e3', '#9fb4c8'])];
  },
  sopka(ctx) {
    return [lavaBursts(ctx), lavaBursts(ctx)];
  },
  vesmir(ctx) {
    return [saucer(ctx), shootingStars(ctx)];
  },
};

/**
 * @param {object} theme
 * @param {object} layout  { halfW, halfH, cells } in 3D units
 * @param {Function} rng  random numbers (makeRng)
 * @param {{fx: object, shore: object|null, camera: THREE.Camera}} tools
 *   fx = the particle effects, shore = the land texture from shore.js
 * @returns {{object: THREE.Group, update: Function}} update(time, dt)
 */
export function buildLife(theme, layout, rng, { fx, shore, camera }) {
  const group = new THREE.Group();
  group.userData.noShore = true;
  const ctx = { group, rng, layout, theme, fx, shore, camera, level: theme.liquid?.level ?? 0 };
  const updates = (WORLDS[theme.decor] ?? (() => []))(ctx);
  return { object: group, update: (time, dt) => { for (const fn of updates) fn(time, dt); } };
}
