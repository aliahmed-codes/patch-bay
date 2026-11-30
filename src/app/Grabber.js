import * as THREE from "three";

export default class Grabber {
  constructor(canvas, camera, sim, panel) {
    this.canvas = canvas;
    this.camera = camera;
    this.sim = sim;
    this.panel = panel;
    this.controls = null;
    this.onPlug = () => {};
    this.plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -1);
    this.ray = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();
    this.point = new THREE.Vector3();
    this.probe = new THREE.Vector3();
    this.holding = null;
    this.jack = -1;

    canvas.addEventListener("pointerdown", (event) => this.down(event));
    window.addEventListener("pointermove", (event) => this.move(event));
    window.addEventListener("pointerup", () => this.up());
    window.addEventListener("pointercancel", () => this.up());
  }

  screen(index, rect) {
    const i = index * 3;
    this.probe.set(this.sim.pos[i], this.sim.pos[i + 1], this.sim.pos[i + 2]).project(this.camera);
    return [(this.probe.x * 0.5 + 0.5) * rect.width + rect.left, (-this.probe.y * 0.5 + 0.5) * rect.height + rect.top];
  }

  pick(event) {
    const { sim } = this;
    const rect = this.canvas.getBoundingClientRect();
    let best = null;
    let bestDist = 36 * 36;

    for (let c = 0; c < sim.cables; c++) {
      if (!sim.active[c]) continue;

      for (let end = 0; end < 2; end++) {
        const index = sim.endIndex(c, end);
        const [x, y] = this.screen(index, rect);
        const d = (x - event.clientX) ** 2 + (y - event.clientY) ** 2;

        if (d < bestDist) {
          best = { type: "end", cable: c, end, index };
          bestDist = d;
        }
      }
    }

    if (best) return best;

    bestDist = 22 * 22;

    for (let c = 0; c < sim.cables; c++) {
      if (!sim.active[c]) continue;

      for (let k = 2; k < sim.points - 2; k++) {
        const index = c * sim.points + k;
        const [x, y] = this.screen(index, rect);
        const d = (x - event.clientX) ** 2 + (y - event.clientY) ** 2;

        if (d < bestDist) {
          best = { type: "body", cable: c, index };
          bestDist = d;
        }
      }
    }

    return best;
  }

  aim(event) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouse.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    );
    this.ray.setFromCamera(this.mouse, this.camera);
    return this.ray.ray.intersectPlane(this.plane, this.point);
  }

  down(event) {
    const hit = this.pick(event);

    if (!hit) return;

    const { sim } = this;
    const i = hit.index * 3;

    if (hit.type === "end") {
      sim.unplug(hit.cable, hit.end);
      this.plane.constant = -1.1;
    } else {
      this.plane.constant = -Math.max(sim.pos[i + 2], 0.3);
    }

    this.holding = hit;
    const target = this.aim(event) ? [this.point.x, this.point.y, this.point.z] : [sim.pos[i], sim.pos[i + 1], sim.pos[i + 2]];
    sim.grab(hit.index, target);

    if (this.controls) this.controls.enabled = false;
    document.body.classList.add("is-grabbing");
  }

  move(event) {
    if (!this.holding) {
      document.body.classList.toggle("can-grab", Boolean(this.pick(event)));
      return;
    }

    if (!this.aim(event)) return;

    this.sim.move([this.point.x, this.point.y, this.point.z]);

    if (this.holding.type === "end") {
      const [x, y] = this.sim.target;
      this.jack = this.sim.nearestFreeJack(x, y, 0.7, this.holding.cable, this.holding.end);
      this.panel.hover(this.jack);
    }
  }

  up() {
    if (!this.holding) return;

    const { sim } = this;
    sim.release();

    if (this.holding.type === "end" && this.jack >= 0) {
      sim.plug(this.holding.cable, this.holding.end, this.jack);
      this.onPlug(this.jack, this.holding.cable);
    }

    this.holding = null;
    this.jack = -1;
    this.panel.hover(-1);
    if (this.controls) this.controls.enabled = true;
    document.body.classList.remove("is-grabbing");
  }
}
