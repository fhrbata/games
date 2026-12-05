// The robot model. It is built from simple shapes. Its face is a small canvas
// texture, so the robot can blink and show how it feels.
//
// The model looks toward -Z. That is north on the map.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TAU, glowSprite } from './util.js';
import { bevel, detail, seg } from './quality.js';
import { markGlow, rimmed } from './glow.js';

const EYE = '#63f1ff';

// Draws the face on the visor. The drawing is 256 x 128 units. k = canvas pixels
// per unit (the canvas is bigger at a higher graphics quality).
function drawFace(c, mood, look, k) {
  c.setTransform(k, 0, 0, k, 0, 0);
  c.clearRect(0, 0, 256, 128);
  c.fillStyle = EYE;
  c.strokeStyle = EYE;
  c.shadowColor = EYE;
  c.shadowBlur = 14 * k;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const lx = 78 + look * 16, rx = 178 + look * 16, y = 60;
  const each = (fn) => { fn(lx); fn(rx); };
  switch (mood) {
    case 'blink':
      c.lineWidth = 10;
      each((x) => { c.beginPath(); c.moveTo(x - 20, y + 4); c.lineTo(x + 20, y + 4); c.stroke(); });
      break;
    case 'happy':
      c.lineWidth = 12;
      each((x) => { c.beginPath(); c.arc(x, y + 14, 22, Math.PI * 1.12, Math.PI * 1.88); c.stroke(); });
      c.lineWidth = 7;
      c.beginPath(); c.arc(128, 84, 16, Math.PI * 0.15, Math.PI * 0.85); c.stroke();
      break;
    case 'dizzy':
      c.lineWidth = 10;
      each((x) => {
        c.beginPath(); c.moveTo(x - 17, y - 17); c.lineTo(x + 17, y + 17); c.moveTo(x + 17, y - 17); c.lineTo(x - 17, y + 17); c.stroke();
      });
      c.lineWidth = 6;
      c.beginPath();
      for (let i = 0; i <= 4; i++) c.lineTo(104 + i * 12, 100 + (i % 2 ? -6 : 6));
      c.stroke();
      break;
    case 'wow':
      each((x) => { c.beginPath(); c.arc(x, y, 24, 0, TAU); c.fill(); });
      c.lineWidth = 7;
      c.beginPath(); c.ellipse(128, 100, 9, 11, 0, 0, TAU); c.stroke();
      break;
    case 'sad':
      c.lineWidth = 11;
      c.beginPath(); c.moveTo(lx - 20, y - 6); c.lineTo(lx + 18, y + 8); c.stroke();
      c.beginPath(); c.moveTo(rx + 20, y - 6); c.lineTo(rx - 18, y + 8); c.stroke();
      c.lineWidth = 6;
      c.beginPath(); c.arc(128, 108, 14, Math.PI * 1.2, Math.PI * 1.8); c.stroke();
      break;
    case 'think':
      each((x) => { c.beginPath(); c.roundRect(x - 19, y - 12, 38, 30, 12); c.fill(); });
      break;
    default: // idle
      each((x) => { c.beginPath(); c.roundRect(x - 20, y - 27, 40, 54, 17); c.fill(); });
  }
}

export class RobotModel {
  constructor({ color = '#ff8a3d' } = {}) {
    // root: position on the map and direction. body: bobbing, tilting, squashing.
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);

    const white = rimmed(new THREE.MeshStandardMaterial({ color: '#f6f8fc', roughness: 0.32, metalness: 0.05 }));
    const grey = new THREE.MeshStandardMaterial({ color: '#8f99b3', roughness: 0.5, metalness: 0.3 });
    const dark = new THREE.MeshStandardMaterial({ color: '#272c3a', roughness: 0.85 });
    this.accent = rimmed(new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.05 }));
    this.accentGlow = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 0.4 });

    const add = (parent, geometry, material, x, y, z) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      parent.add(mesh);
      return mesh;
    };

    // Wheels
    this.wheels = [];
    for (const side of [-1, 1]) {
      const wheel = new THREE.Group();
      const tyre = add(wheel, new THREE.CylinderGeometry(0.16, 0.16, 0.1, seg(22)), dark, 0, 0, 0);
      tyre.rotation.z = Math.PI / 2;
      const hub = add(wheel, new THREE.CylinderGeometry(0.085, 0.085, 0.11, detail.smooth ? seg(22) : 6), this.accent, 0, 0, 0);
      hub.rotation.z = Math.PI / 2;
      wheel.position.set(side * 0.26, 0.16, 0.02);
      this.body.add(wheel);
      this.wheels.push(wheel);
    }
    add(this.body, new THREE.SphereGeometry(0.06, seg(12), seg(8)), dark, 0, 0.06, 0.17);

    // Body
    add(this.body, new RoundedBoxGeometry(0.42, 0.34, 0.38, bevel(4), 0.11), white, 0, 0.36, 0);
    add(this.body, new RoundedBoxGeometry(0.24, 0.13, 0.04, bevel(3), 0.02), this.accent, 0, 0.37, -0.185);
    const lightMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
    for (const lx of [-0.06, 0, 0.06]) add(this.body, new THREE.SphereGeometry(0.018, seg(8), seg(6)), lightMat, lx, 0.37, -0.207).castShadow = false;
    add(this.body, new THREE.CylinderGeometry(0.075, 0.09, 0.07, seg(14)), grey, 0, 0.555, 0);

    // Head: turns a little on its own, so the robot can look around.
    this.head = new THREE.Group();
    this.head.position.y = 0.77;
    this.body.add(this.head);
    add(this.head, new RoundedBoxGeometry(0.56, 0.37, 0.43, bevel(4), 0.13), white, 0, 0, 0);
    add(this.head, new RoundedBoxGeometry(0.45, 0.25, 0.06, bevel(3), 0.03), new THREE.MeshStandardMaterial({ color: '#0e1320', roughness: 0.15, metalness: 0.3 }), 0, 0, -0.198);
    for (const side of [-1, 1]) {
      const ear = add(this.head, new THREE.CylinderGeometry(0.075, 0.075, 0.06, seg(16)), this.accent, side * 0.295, 0, 0);
      ear.rotation.z = Math.PI / 2;
    }
    add(this.head, new THREE.CylinderGeometry(0.013, 0.013, 0.16, seg(6)), grey, 0, 0.26, 0);
    this.bulb = add(this.head, new THREE.SphereGeometry(0.048, seg(14), seg(10)), this.accentGlow, 0, 0.36, 0);
    this.bulbGlow = glowSprite(color, 0.42, 0.75);
    this.bulbGlow.position.y = 0.36;
    this.head.add(this.bulbGlow);

    // Face
    this.faceScale = Math.min(detail.texture, 2);
    this.faceCanvas = document.createElement('canvas');
    this.faceCanvas.width = 256 * this.faceScale;
    this.faceCanvas.height = 128 * this.faceScale;
    this.faceTexture = new THREE.CanvasTexture(this.faceCanvas);
    this.faceTexture.colorSpace = THREE.SRGBColorSpace;
    this.faceTexture.anisotropy = detail.anisotropy;
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(0.42, 0.21),
      new THREE.MeshBasicMaterial({ map: this.faceTexture, transparent: true, toneMapped: false, depthWrite: false }),
    );
    face.position.set(0, 0, -0.2295);
    face.rotation.y = Math.PI;
    this.head.add(face);

    // Arms
    this.arms = [];
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      add(arm, new THREE.CapsuleGeometry(0.04, 0.13, seg(4), seg(8)), white, 0, -0.1, 0);
      add(arm, new THREE.SphereGeometry(0.058, seg(12), seg(8)), this.accent, 0, -0.21, 0);
      arm.position.set(side * 0.255, 0.47, 0);
      arm.rotation.z = side * 0.12;
      this.body.add(arm);
      this.arms.push(arm);
    }

    // A small arrow on the ground that shows where "forward" is.
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.16); shape.lineTo(0.15, -0.06); shape.lineTo(0.05, -0.06); shape.lineTo(0, 0.02); shape.lineTo(-0.05, -0.06); shape.lineTo(-0.15, -0.06);
    shape.closePath();
    this.arrow = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false }));
    this.arrow.material.userData.noGlow = true;
    this.arrow.rotation.x = -Math.PI / 2;
    this.arrow.position.set(0, 0.014, -0.53);
    this.root.add(this.arrow);

    this.mood = '';
    this.look = 0;
    this.moodUntil = 0;
    this.nextBlink = 2;
    this.blinkUntil = 0;
    this.spin = 0;      // wheel rotation
    this.armSwing = 0;  // extra arm angle, set by animations
    this.setFace('idle');
  }

  setColor(color) {
    this.accent.color.set(color);
    this.accentGlow.color.set(color);
    this.accentGlow.emissive.set(color);
    this.bulbGlow.material.color.set(color);
  }

  /** @param {string} mood  idle | happy | dizzy | wow | sad | think | blink */
  setFace(mood, look = 0) {
    if (mood === this.mood && look === this.look) return;
    this.mood = mood;
    this.look = look;
    drawFace(this.faceCanvas.getContext('2d'), mood, look, this.faceScale);
    this.faceTexture.needsUpdate = true;
  }

  // Shows a mood for a short time, then goes back to the idle face.
  flashFace(mood, seconds, time) {
    this.setFace(mood);
    this.moodUntil = time + seconds;
  }

  // Idle life: blinking, a glowing antenna, slow breathing.
  update(time) {
    if (this.moodUntil && time > this.moodUntil) { this.moodUntil = 0; this.setFace('idle'); }
    if (this.mood === 'idle' && time > this.nextBlink) { this.setFace('blink'); this.blinkUntil = time + 0.13; }
    if (this.mood === 'blink' && this.blinkUntil && time > this.blinkUntil) {
      this.blinkUntil = 0;
      this.setFace('idle');
      this.nextBlink = time + 2.2 + Math.random() * 3;
    }
    this.bulbGlow.material.opacity = 0.6 + Math.sin(time * 4) * 0.2;
    this.head.position.y = 0.77 + Math.sin(time * 2.1) * 0.008;
    for (const w of this.wheels) w.rotation.x = this.spin;
    this.arms[0].rotation.x = Math.sin(time * 2.1) * 0.06 + this.armSwing;
    this.arms[1].rotation.x = -Math.sin(time * 2.1) * 0.06 + this.armSwing;
  }
}
