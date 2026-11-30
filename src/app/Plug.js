import * as THREE from "three";

const UP = new THREE.Vector3(0, 1, 0);

export default class Plug {
  constructor(color, metal) {
    this.group = new THREE.Group();
    this.direction = new THREE.Vector3();

    const boot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.13, 0.26, 20),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.25, roughness: 0.4 })
    );
    boot.position.y = 0.13;

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.2, 20), metal);
    sleeve.position.y = 0.36;

    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.2, 12), metal);
    tip.position.y = 0.56;

    [boot, sleeve, tip].forEach((part) => {
      part.castShadow = true;
      this.group.add(part);
    });

    this.group.visible = false;
  }

  update(pos, end, neighbor) {
    const i = end * 3;
    const j = neighbor * 3;

    this.direction.set(pos[i] - pos[j], pos[i + 1] - pos[j + 1], pos[i + 2] - pos[j + 2]).normalize();
    this.group.position.set(pos[i], pos[i + 1], pos[i + 2]);
    this.group.quaternion.setFromUnitVectors(UP, this.direction);
  }
}
