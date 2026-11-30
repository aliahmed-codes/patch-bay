import * as THREE from "three";
import Stage from "./Stage";
import Panel from "./Panel";
import CableSim from "./CableSim";
import CableMesh from "./CableMesh";
import Plug from "./Plug";
import Grabber from "./Grabber";
import { SIM, JACKS, COLORS, START_PATCH } from "./config";

class App {
  constructor() {
    this.stage = new Stage(document.getElementById("stage"));
    this.sim = new CableSim(JACKS);
    this.panel = new Panel(this.stage.scene, JACKS);
    this.grabber = new Grabber(this.stage.canvas, this.stage.camera, this.sim, this.panel);
    this.stage.createControls();
    this.grabber.controls = this.stage.controls;
    this.grabber.onPlug = (jack) => this.panel.flash(jack);

    const metal = new THREE.MeshStandardMaterial({ color: "#d6d9df", metalness: 1, roughness: 0.25 });

    this.cables = COLORS.map((color) => {
      const cable = new CableMesh(SIM.points, color);
      const plugs = [new Plug(color, metal), new Plug(color, metal)];
      this.stage.scene.add(cable.mesh, plugs[0].group, plugs[1].group);
      return { mesh: cable, plugs, color };
    });

    this.time = 0;
    this.accumulator = 0;
    this.paused = false;
    this.last = performance.now();

    this.bind();
    this.resize();
    this.patch();
    requestAnimationFrame((now) => this.tick(now));
  }

  bind() {
    window.addEventListener("resize", () => this.resize());
    document.querySelector("[data-add]").addEventListener("click", () => this.addRandom());
    document.querySelector("[data-unplug]").addEventListener("click", () => this.sim.unplugAll());
    document.querySelector("[data-reset]").addEventListener("click", () => this.patch());

    window.addEventListener("keydown", (event) => {
      const key = event.key.toLowerCase();
      if (key === " ") this.paused = !this.paused;
      if (key === "n") this.addRandom();
      if (key === "u") this.sim.unplugAll();
      if (key === "r") this.patch();
    });
  }

  patch() {
    this.sim.reset();
    START_PATCH.forEach(([a, b]) => this.sim.add(a, b));
  }

  addRandom() {
    const free = JACKS.map((_, j) => j).filter((j) => this.sim.occupied[j] < 0);
    const pairs = [];

    free.forEach((a) => {
      free.forEach((b) => {
        const d = Math.hypot(JACKS[a].x - JACKS[b].x, JACKS[a].y - JACKS[b].y);
        if (a < b && d > 1.5 && d < 4.6) pairs.push([a, b]);
      });
    });

    if (!pairs.length) return;

    const [a, b] = pairs[Math.floor(Math.random() * pairs.length)];
    const cable = this.sim.add(a, b);

    if (cable >= 0) {
      this.panel.flash(a);
      this.panel.flash(b);
    }
  }

  resize() {
    this.stage.resize();
  }

  syncLeds() {
    JACKS.forEach((_, j) => {
      const owner = this.sim.occupied[j];
      const cable = owner >= 0 ? Math.floor(owner / 2) : -1;
      this.panel.setLed(j, cable >= 0 && this.sim.isLive(cable) ? COLORS[cable] : null);
    });
  }

  tick(now) {
    const frame = Math.min((now - this.last) / 1000, 1 / 20);
    this.last = now;

    if (!this.paused) {
      this.accumulator += frame;
      this.time += frame;

      while (this.accumulator >= SIM.step) {
        this.sim.step();
        this.accumulator -= SIM.step;
      }
    }

    this.cables.forEach(({ mesh, plugs }, c) => {
      const visible = Boolean(this.sim.active[c]);
      mesh.mesh.visible = visible;
      plugs.forEach((plug) => (plug.group.visible = visible));

      if (!visible) return;

      mesh.update(this.sim.pos, c, SIM.radius, this.time, this.sim.isLive(c));
      plugs.forEach((plug, end) => plug.update(this.sim.pos, this.sim.endIndex(c, end), this.sim.neighborIndex(c, end)));
    });

    this.syncLeds();
    this.panel.update(frame);
    this.stage.render();
    requestAnimationFrame((time) => this.tick(time));
  }
}

Promise.all([document.fonts.load("800 20px Inter"), document.fonts.load("500 20px Inter")]).finally(() => new App());
