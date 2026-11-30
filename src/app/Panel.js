import * as THREE from "three";
import { PANEL, KNOBS, MODULES } from "./config";

export default class Panel {
  constructor(scene, jacks) {
    this.jacks = jacks;
    this.group = new THREE.Group();
    this.metal = new THREE.MeshStandardMaterial({ color: "#c9ccd3", metalness: 0.9, roughness: 0.3 });
    this.rings = [];
    this.leds = [];
    this.glow = new Float32Array(jacks.length);
    this.hovered = -1;

    this.group.add(this.createFace(), this.createDesk());
    jacks.forEach((jack) => this.addJack(jack));
    KNOBS.forEach((knob, i) => this.addKnob(knob, i));
    scene.add(this.group);
  }

  toCanvas(x, y, canvas) {
    return [
      ((x + PANEL.width / 2) / PANEL.width) * canvas.width,
      ((PANEL.height / 2 - y) / PANEL.height) * canvas.height,
    ];
  }

  drawLabels() {
    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = Math.round((2048 * PANEL.height) / PANEL.width);
    const ctx = canvas.getContext("2d");

    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, "#22252d");
    gradient.addColorStop(1, "#16181d");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.025})`;
      ctx.fillRect(Math.random() * canvas.width, 0, 1, canvas.height);
    }

    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 3;
    [-1.4, 1.4].forEach((x) => {
      const [cx] = this.toCanvas(x, 0, canvas);
      ctx.beginPath();
      ctx.moveTo(cx, 30);
      ctx.lineTo(cx, canvas.height - 30);
      ctx.stroke();
    });

    ctx.fillStyle = "rgba(240,240,245,0.85)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 34px Inter, sans-serif";
    MODULES.forEach((module) => {
      const [cx, cy] = this.toCanvas(module.x, 2.9, canvas);
      ctx.fillText(module.title, cx, cy);
    });

    ctx.font = "500 24px Inter, sans-serif";
    ctx.fillStyle = "rgba(240,240,245,0.6)";
    this.jacks.forEach((jack) => {
      const [cx, cy] = this.toCanvas(jack.x, jack.y - 0.46, canvas);
      ctx.fillText(jack.label, cx, cy);
    });

    ctx.textAlign = "left";
    ctx.font = "800 26px Inter, sans-serif";
    ctx.fillStyle = "rgba(240,240,245,0.5)";
    const [bx, by] = this.toCanvas(-4.5, -2.85, canvas);
    ctx.fillText("PATCH BAY  /  MK I", bx, by);

    ctx.fillStyle = "#0d0e11";
    [
      [-4.55, 2.95],
      [4.55, 2.95],
      [-4.55, -2.95],
      [4.55, -2.95],
    ].forEach(([x, y]) => {
      const [cx, cy] = this.toCanvas(x, y, canvas);
      ctx.beginPath();
      ctx.arc(cx, cy, 16, 0, Math.PI * 2);
      ctx.fill();
    });

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  }

  createFace() {
    const side = new THREE.MeshStandardMaterial({ color: "#111318", metalness: 0.6, roughness: 0.5 });
    const front = new THREE.MeshStandardMaterial({ map: this.drawLabels(), metalness: 0.55, roughness: 0.55 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(PANEL.width, PANEL.height, 0.3), [
      side,
      side,
      side,
      side,
      front,
      side,
    ]);
    mesh.position.z = -0.15;
    mesh.receiveShadow = true;
    return mesh;
  }

  createDesk() {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 30),
      new THREE.MeshStandardMaterial({ color: "#14120f", roughness: 0.85 })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, PANEL.floor, 14.7);
    mesh.receiveShadow = true;
    return mesh;
  }

  addJack(jack) {
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.06, 6), this.metal);
    nut.rotation.x = Math.PI / 2;
    nut.position.set(jack.x, jack.y, 0.03);

    const ringMaterial = new THREE.MeshStandardMaterial({
      color: "#9da2ab",
      metalness: 0.9,
      roughness: 0.25,
      emissive: "#ffffff",
      emissiveIntensity: 0,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 10, 32), ringMaterial);
    ring.position.set(jack.x, jack.y, 0.07);

    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), new THREE.MeshBasicMaterial({ color: "#050506" }));
    hole.position.set(jack.x, jack.y, 0.071);

    const ledMaterial = new THREE.MeshStandardMaterial({ color: "#2a2c31", emissive: "#000000", roughness: 0.3 });
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), ledMaterial);
    led.position.set(jack.x + 0.36, jack.y + 0.3, 0.03);

    this.rings.push(ringMaterial);
    this.leds.push(ledMaterial);
    this.group.add(nut, ring, hole, led);
  }

  addKnob(knob, i) {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.27, 0.3, 0.26, 40),
      new THREE.MeshStandardMaterial({ color: "#2b2e36", roughness: 0.5 })
    );
    body.rotation.x = Math.PI / 2;
    body.position.set(knob.x, knob.y, 0.13);
    body.castShadow = true;

    const mark = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.02), new THREE.MeshBasicMaterial({ color: "#f2f2f2" }));

    const holder = new THREE.Group();
    holder.position.set(knob.x, knob.y, 0);
    holder.rotation.z = -2.2 + ((i * 1.7) % 4.4);
    mark.position.set(0, 0.16, 0.27);
    holder.add(mark);

    this.group.add(body, holder);
  }

  hover(jack) {
    this.hovered = jack;
  }

  flash(jack) {
    this.glow[jack] = 1;
  }

  setLed(jack, color) {
    const led = this.leds[jack];

    if (color) {
      led.emissive.set(color);
      led.emissiveIntensity = 2.2;
    } else {
      led.emissive.set("#000000");
    }
  }

  update(dt) {
    this.rings.forEach((ring, j) => {
      this.glow[j] = Math.max(0, this.glow[j] - dt * 2.2);
      const hover = j === this.hovered ? 0.9 : 0;
      ring.emissiveIntensity = Math.max(hover, this.glow[j] * 2.5);
    });
  }
}
