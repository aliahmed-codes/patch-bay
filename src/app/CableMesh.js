import * as THREE from "three";

export default class CableMesh {
  constructor(points, color, sides = 10) {
    this.points = points;
    this.sides = sides;
    this.uniforms = {
      uTime: { value: 0 },
      uLive: { value: 0 },
      uOffset: { value: Math.random() },
    };

    const count = points * sides + 2;
    this.positions = new Float32Array(count * 3);
    this.normals = new Float32Array(count * 3);
    this.tangents = new Float32Array(points * 3);
    this.frame = new Float32Array(points * 6);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute("normal", new THREE.BufferAttribute(this.normals, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute("aAlong", new THREE.BufferAttribute(this.buildAlong(), 1));
    geometry.setIndex(this.buildIndex());

    this.material = this.createMaterial(color);
    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  createMaterial(color) {
    const material = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 1,
      roughness: 0.35,
      metalness: 0.1,
    });

    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);

      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float aAlong;\nvarying float vAlong;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvAlong = aAlong;");

      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform float uTime;\nuniform float uLive;\nuniform float uOffset;\nvarying float vAlong;"
        )
        .replace(
          "#include <emissivemap_fragment>",
          [
            "#include <emissivemap_fragment>",
            "float pulse = pow(fract(vAlong * 2.5 - uTime * 0.7 + uOffset), 10.0);",
            "totalEmissiveRadiance *= mix(0.15, 0.32 + pulse * 2.0, uLive);",
          ].join("\n")
        );
    };

    return material;
  }

  buildAlong() {
    const along = new Float32Array(this.points * this.sides + 2);

    for (let k = 0; k < this.points; k++) {
      for (let s = 0; s < this.sides; s++) along[k * this.sides + s] = k / (this.points - 1);
    }

    along[this.points * this.sides + 1] = 1;
    return along;
  }

  buildIndex() {
    const { points, sides } = this;
    const index = [];
    const first = points * sides;
    const last = first + 1;

    for (let k = 0; k < points - 1; k++) {
      for (let s = 0; s < sides; s++) {
        const a = k * sides + s;
        const b = k * sides + ((s + 1) % sides);
        const c = a + sides;
        const d = b + sides;
        index.push(a, b, c, b, d, c);
      }
    }

    for (let s = 0; s < sides; s++) {
      index.push(first, (s + 1) % sides, s);
      const a = (points - 1) * sides + s;
      const b = (points - 1) * sides + ((s + 1) % sides);
      index.push(last, a, b);
    }

    return index;
  }

  computeFrames(pos, start) {
    const { points, tangents, frame } = this;

    for (let k = 0; k < points; k++) {
      const a = (start + Math.max(k - 1, 0)) * 3;
      const b = (start + Math.min(k + 1, points - 1)) * 3;
      const tx = pos[b] - pos[a];
      const ty = pos[b + 1] - pos[a + 1];
      const tz = pos[b + 2] - pos[a + 2];
      const len = Math.hypot(tx, ty, tz) || 1;
      tangents[k * 3] = tx / len;
      tangents[k * 3 + 1] = ty / len;
      tangents[k * 3 + 2] = tz / len;
    }

    let nx = 0;
    let ny = 1;
    let nz = 0;

    for (let k = 0; k < points; k++) {
      const tx = tangents[k * 3];
      const ty = tangents[k * 3 + 1];
      const tz = tangents[k * 3 + 2];

      if (k === 0 && Math.abs(ty) > 0.9) {
        ny = 0;
        nz = 1;
      }

      const d = nx * tx + ny * ty + nz * tz;
      nx -= tx * d;
      ny -= ty * d;
      nz -= tz * d;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl;
      ny /= nl;
      nz /= nl;

      const f = k * 6;
      frame[f] = nx;
      frame[f + 1] = ny;
      frame[f + 2] = nz;
      frame[f + 3] = ty * nz - tz * ny;
      frame[f + 4] = tz * nx - tx * nz;
      frame[f + 5] = tx * ny - ty * nx;
    }
  }

  update(pos, cable, radius, time, live) {
    const { points, sides, positions, normals, tangents, frame } = this;
    const start = cable * points;

    this.uniforms.uTime.value = time;
    this.uniforms.uLive.value += ((live ? 1 : 0) - this.uniforms.uLive.value) * 0.08;
    this.computeFrames(pos, start);

    for (let k = 0; k < points; k++) {
      const p = (start + k) * 3;
      const f = k * 6;

      for (let s = 0; s < sides; s++) {
        const angle = (s / sides) * Math.PI * 2;
        const c = Math.cos(angle);
        const sn = Math.sin(angle);
        const ox = frame[f] * c + frame[f + 3] * sn;
        const oy = frame[f + 1] * c + frame[f + 4] * sn;
        const oz = frame[f + 2] * c + frame[f + 5] * sn;
        const v = (k * sides + s) * 3;

        positions[v] = pos[p] + ox * radius;
        positions[v + 1] = pos[p + 1] + oy * radius;
        positions[v + 2] = pos[p + 2] + oz * radius;
        normals[v] = ox;
        normals[v + 1] = oy;
        normals[v + 2] = oz;
      }
    }

    [
      [0, -1],
      [points - 1, 1],
    ].forEach(([k, dir], n) => {
      const p = (start + k) * 3;
      const v = (points * sides + n) * 3;
      const t = k * 3;

      positions[v] = pos[p] + tangents[t] * radius * 0.6 * dir;
      positions[v + 1] = pos[p + 1] + tangents[t + 1] * radius * 0.6 * dir;
      positions[v + 2] = pos[p + 2] + tangents[t + 2] * radius * 0.6 * dir;
      normals[v] = tangents[t] * dir;
      normals[v + 1] = tangents[t + 1] * dir;
      normals[v + 2] = tangents[t + 2] * dir;
    });

    const geometry = this.mesh.geometry;
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.normal.needsUpdate = true;
  }
}
