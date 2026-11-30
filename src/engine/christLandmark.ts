import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const CHRIST_PEAK = { x: 24, y: 111.3, z: -210 };

export function createChristLandmark() {
  const root = new THREE.Group();
  root.name = 'christ-landmark';
  const rock = new THREE.MeshStandardMaterial({ color: 0x6a7768, roughness: 0.96 });
  const geometry = new THREE.SphereGeometry(1, 32, 20);
  const positions = geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i++) positions.setY(i, Math.min(0.97, positions.getY(i)));
  geometry.computeVertexNormals();
  const mountain = new THREE.Mesh(geometry, rock);
  mountain.name = 'cristo-mountain';
  mountain.scale.set(66, 90, 63);
  mountain.position.set(CHRIST_PEAK.x, 24, CHRIST_PEAK.z);
  root.add(mountain);

  const statue = new THREE.Group();
  statue.name = 'cristo-redentor';
  statue.position.set(CHRIST_PEAK.x, CHRIST_PEAK.y, CHRIST_PEAK.z);
  const stone = new THREE.MeshStandardMaterial({ color: 0xdad9cd, roughness: 0.9, metalness: 0, emissive: 0x24221e, emissiveIntensity: 0.08 });
  const pedestalMaterial = new THREE.MeshStandardMaterial({ color: 0xb6b8ad, roughness: 0.92 });
  const parts: THREE.Mesh[] = [];
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, material = stone) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    parts.push(mesh);
    return mesh;
  };
  box(12, 1.4, 9, 0, 0.7, 0, pedestalMaterial);
  box(9.5, 1.4, 6.5, 0, 2.1, 0, pedestalMaterial);
  box(6.9, 0.8, 4.7, 0, 3.2, 0, pedestalMaterial);
  const robe = new THREE.Mesh(new THREE.CylinderGeometry(2.65, 3.3, 14, 10), stone);
  robe.position.y = 10.6;
  robe.scale.z = 0.6;
  parts.push(robe);
  box(6.2, 2.3, 3, 0, 17, 0);
  for (const direction of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.22, 10.5, 8), stone);
    arm.rotation.z = direction * -Math.PI / 2;
    arm.position.set(direction * 7.9, 17.65, 0);
    parts.push(arm);
    box(1.25, 0.48, 1.25, direction * 13.6, 17.7, 0.15);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.6, 2.1), stone);
    sleeve.position.set(direction * 6.25, 16.8, 0);
    sleeve.rotation.z = direction * 0.055;
    parts.push(sleeve);
  }
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.85, 1.3, 10), stone);
  neck.position.y = 18.9;
  parts.push(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(1.3, 12, 10), stone);
  head.scale.set(0.76, 1.18, 0.88);
  head.position.set(0, 20.5, 0.17);
  parts.push(head);
  box(0.24, 0.54, 0.35, 0, 20.5, 1.25);
  for (let i = -2; i <= 2; i++) {
    const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.13, 12, 4), stone);
    fold.position.set(i * 0.92, 9.8, 1.63);
    fold.rotation.z = -i * 0.025;
    parts.push(fold);
  }
  // Two static batches keep the distant sculpture inexpensive to render.
  for (const material of [stone, pedestalMaterial]) {
    const geometries = parts.filter(part => part.material === material).map(part => {
      part.updateMatrix();
      return part.geometry.clone().applyMatrix4(part.matrix);
    });
    const merged = mergeGeometries(geometries);
    if (merged) statue.add(new THREE.Mesh(merged, material));
    geometries.forEach(item => item.dispose());
  }
  parts.forEach(part => part.geometry.dispose());
  statue.userData.armSpan = 28.45;
  statue.userData.height = 22.1;
  root.add(statue);
  return root;
}