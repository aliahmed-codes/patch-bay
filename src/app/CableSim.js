import SpatialHash from "./SpatialHash";
import { SIM, PANEL } from "./config";

export default class CableSim {
  constructor(jacks) {
    this.jacks = jacks;
    this.cables = SIM.cables;
    this.points = SIM.points;
    this.total = this.cables * this.points;
    this.pos = new Float32Array(this.total * 3);
    this.prev = new Float32Array(this.total * 3);
    this.pinned = new Uint8Array(this.total);
    this.active = new Uint8Array(this.cables);
    this.ends = Array.from({ length: this.cables }, () => [-1, -1]);
    this.occupied = new Int32Array(jacks.length).fill(-1);
    this.ids = new Int32Array(this.total);
    this.idCount = 0;
    this.hash = new SpatialHash(SIM.radius * 2.2, this.total);
    this.grabbed = -1;
    this.target = [0, 0, 0];
    this.friction = 0.5;
  }

  endIndex(cable, end) {
    return cable * this.points + (end === 0 ? 0 : this.points - 1);
  }

  neighborIndex(cable, end) {
    return cable * this.points + (end === 0 ? 1 : this.points - 2);
  }

  isLive(cable) {
    return this.ends[cable][0] >= 0 && this.ends[cable][1] >= 0;
  }

  freeCable() {
    return this.active.indexOf(0);
  }

  path(a, b, sag, t) {
    const bend = Math.sin(Math.PI * t);
    return [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t - sag * bend,
      a[2] + (b[2] - a[2]) * t + 0.35 * bend,
    ];
  }

  pathLength(a, b, sag) {
    let length = 0;
    let last = this.path(a, b, sag, 0);

    for (let k = 1; k <= 40; k++) {
      const p = this.path(a, b, sag, k / 40);
      length += Math.hypot(p[0] - last[0], p[1] - last[1], p[2] - last[2]);
      last = p;
    }

    return length;
  }

  add(jackA, jackB) {
    const cable = this.freeCable();

    if (cable < 0 || jackA === jackB) return -1;
    if (this.occupied[jackA] >= 0 || this.occupied[jackB] >= 0) return -1;

    const depth = SIM.plug + SIM.segment;
    const a = [this.jacks[jackA].x, this.jacks[jackA].y, depth];
    const b = [this.jacks[jackB].x, this.jacks[jackB].y, depth];
    const want = (this.points - 1) * SIM.segment;
    let low = 0;
    let high = want;

    for (let n = 0; n < 30; n++) {
      const mid = (low + high) / 2;
      if (this.pathLength(a, b, mid) < want) low = mid;
      else high = mid;
    }

    for (let k = 0; k < this.points; k++) {
      const p = this.path(a, b, low, k / (this.points - 1));
      const i = (cable * this.points + k) * 3;
      this.pos.set(p, i);
      this.prev.set(p, i);
    }

    this.active[cable] = 1;
    this.plug(cable, 0, jackA);
    this.plug(cable, 1, jackB);
    return cable;
  }

  plug(cable, end, jack) {
    this.unplug(cable, end);
    this.ends[cable][end] = jack;
    this.occupied[jack] = cable * 2 + end;
    this.pinned[this.endIndex(cable, end)] = 1;
    this.pinned[this.neighborIndex(cable, end)] = 1;
    this.applyPins();
  }

  unplug(cable, end) {
    const jack = this.ends[cable][end];

    if (jack >= 0) this.occupied[jack] = -1;

    this.ends[cable][end] = -1;
    this.pinned[this.endIndex(cable, end)] = 0;
    this.pinned[this.neighborIndex(cable, end)] = 0;
  }

  unplugAll() {
    for (let c = 0; c < this.cables; c++) {
      if (!this.active[c]) continue;
      this.unplug(c, 0);
      this.unplug(c, 1);
    }
  }

  reset() {
    this.release();
    this.unplugAll();
    this.active.fill(0);
  }

  nearestFreeJack(x, y, reach, cable = -1, end = 0) {
    let best = -1;
    let bestDist = reach;

    this.jacks.forEach((jack, j) => {
      if (this.occupied[j] >= 0) return;
      if (cable >= 0 && !this.canReach(cable, end, j)) return;
      const d = Math.hypot(jack.x - x, jack.y - y);
      if (d < bestDist) {
        best = j;
        bestDist = d;
      }
    });

    return best;
  }

  grab(index, target) {
    this.release();
    this.grabbed = index;
    this.target = this.clamp(target);
  }

  reach(cable, index) {
    const k = index - cable * this.points;
    const limits = [];

    for (let end = 0; end < 2; end++) {
      const jack = this.ends[cable][end];
      if (jack < 0) continue;

      const along = end === 0 ? k : this.points - 1 - k;
      const { x, y } = this.jacks[jack];
      limits.push({ x, y, z: SIM.plug, max: along * SIM.segment * 0.97 });
    }

    return limits;
  }

  clamp(target) {
    if (this.grabbed < 0) return target;

    const cable = Math.floor(this.grabbed / this.points);
    const limits = this.reach(cable, this.grabbed);
    const p = [...target];

    for (let pass = 0; pass < 3; pass++) {
      for (const limit of limits) {
        const dx = p[0] - limit.x;
        const dy = p[1] - limit.y;
        const dz = p[2] - limit.z;
        const d = Math.hypot(dx, dy, dz);

        if (d > limit.max) {
          const s = limit.max / d;
          p[0] = limit.x + dx * s;
          p[1] = limit.y + dy * s;
          p[2] = limit.z + dz * s;
        }
      }
    }

    return p;
  }

  canReach(cable, end, jack) {
    const other = this.ends[cable][1 - end];
    if (other < 0) return true;

    const a = this.jacks[jack];
    const b = this.jacks[other];
    return Math.hypot(a.x - b.x, a.y - b.y) < (this.points - 5) * SIM.segment * 0.9;
  }

  move(target) {
    this.target = this.clamp(target);
  }

  release() {
    this.grabbed = -1;
  }

  weight(p) {
    return this.pinned[p] || p === this.grabbed ? 0 : 1;
  }

  setPoint(p, x, y, z) {
    const i = p * 3;
    this.pos[i] = x;
    this.pos[i + 1] = y;
    this.pos[i + 2] = z;
    this.prev[i] = x;
    this.prev[i + 1] = y;
    this.prev[i + 2] = z;
  }

  applyPins() {
    for (let c = 0; c < this.cables; c++) {
      if (!this.active[c]) continue;

      for (let end = 0; end < 2; end++) {
        const jack = this.ends[c][end];
        if (jack < 0) continue;

        const { x, y } = this.jacks[jack];
        this.setPoint(this.endIndex(c, end), x, y, SIM.plug);
        this.setPoint(this.neighborIndex(c, end), x, y, SIM.plug + SIM.segment);
      }
    }

    if (this.grabbed >= 0) {
      const [x, y, z] = this.target;
      this.setPoint(this.grabbed, x, y, z);
    }
  }

  collectIds() {
    this.idCount = 0;

    for (let c = 0; c < this.cables; c++) {
      if (!this.active[c]) continue;
      for (let k = 0; k < this.points; k++) this.ids[this.idCount++] = c * this.points + k;
    }
  }

  integrate(dt) {
    const g = SIM.gravity * dt * dt;
    const { pos, prev } = this;

    for (let n = 0; n < this.idCount; n++) {
      const p = this.ids[n];
      if (!this.weight(p)) continue;

      const i = p * 3;

      for (let a = 0; a < 3; a++) {
        const v = (pos[i + a] - prev[i + a]) * SIM.damping;
        prev[i + a] = pos[i + a];
        pos[i + a] += v;
      }

      pos[i + 1] += g;
    }
  }

  link(a, b, rest, stiffness) {
    const { pos } = this;
    const wa = this.weight(a);
    const wb = this.weight(b);
    const sum = wa + wb;

    if (!sum) return;

    const i = a * 3;
    const j = b * 3;
    const dx = pos[j] - pos[i];
    const dy = pos[j + 1] - pos[i + 1];
    const dz = pos[j + 2] - pos[i + 2];
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
    const k = ((dist - rest) / dist / sum) * stiffness;

    pos[i] += dx * k * wa;
    pos[i + 1] += dy * k * wa;
    pos[i + 2] += dz * k * wa;
    pos[j] -= dx * k * wb;
    pos[j + 1] -= dy * k * wb;
    pos[j + 2] -= dz * k * wb;
  }

  links() {
    const seg = SIM.segment;

    for (let c = 0; c < this.cables; c++) {
      if (!this.active[c]) continue;

      const base = c * this.points;

      for (let k = 0; k < this.points - 1; k++) this.link(base + k, base + k + 1, seg, 1);
      for (let k = 0; k < this.points - 2; k++) this.link(base + k, base + k + 2, seg * 2, 0.4);
    }
  }

  contacts() {
    const { pos, hash, points } = this;
    const min = SIM.radius * 2;

    hash.build(pos, this.ids, this.idCount);

    for (let n = 0; n < this.idCount; n++) {
      const a = this.ids[n];
      hash.query(pos, a, min);

      for (let q = 0; q < hash.foundCount; q++) {
        const b = hash.found[q];

        if (b <= a) continue;
        if (Math.floor(a / points) === Math.floor(b / points) && b - a <= 2) continue;

        const i = a * 3;
        const j = b * 3;
        const dx = pos[j] - pos[i];
        const dy = pos[j + 1] - pos[i + 1];
        const dz = pos[j + 2] - pos[i + 2];
        const d2 = dx * dx + dy * dy + dz * dz;

        if (d2 >= min * min || d2 === 0) continue;

        const wa = this.weight(a);
        const wb = this.weight(b);
        const sum = wa + wb;

        if (!sum) continue;

        const dist = Math.sqrt(d2);
        const k = (min - dist) / dist / sum;

        pos[i] -= dx * k * wa;
        pos[i + 1] -= dy * k * wa;
        pos[i + 2] -= dz * k * wa;
        pos[j] += dx * k * wb;
        pos[j + 1] += dy * k * wb;
        pos[j + 2] += dz * k * wb;
      }
    }
  }

  rub(i, nx, ny, nz) {
    const { pos, prev } = this;
    const dx = pos[i] - prev[i];
    const dy = pos[i + 1] - prev[i + 1];
    const dz = pos[i + 2] - prev[i + 2];
    const dn = dx * nx + dy * ny + dz * nz;
    const f = this.friction;

    prev[i] += (dx - dn * nx) * f;
    prev[i + 1] += (dy - dn * ny) * f;
    prev[i + 2] += (dz - dn * nz) * f;
  }

  bounds(friction) {
    const { pos } = this;
    const r = SIM.radius;
    const floor = PANEL.floor + r;

    for (let n = 0; n < this.idCount; n++) {
      const p = this.ids[n];
      if (!this.weight(p)) continue;

      const i = p * 3;

      if (pos[i + 2] < r) {
        pos[i + 2] = r;
        if (friction) this.rub(i, 0, 0, 1);
      }

      if (pos[i + 1] < floor) {
        pos[i + 1] = floor;
        if (friction) this.rub(i, 0, 1, 0);
      }
    }
  }

  step(dt = SIM.step) {
    this.collectIds();
    if (!this.idCount) return;

    this.integrate(dt);
    this.applyPins();

    for (let it = 0; it < SIM.iterations; it++) {
      this.links();
      if (it % 2 === 0) this.contacts();
      this.bounds(it === SIM.iterations - 1);
    }
  }
}
