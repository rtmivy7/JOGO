import * as THREE from 'three';
import type { WeaponViewmodelRig } from './weaponModels';
import { applyBlackWeaponFinish } from './weaponFinish';

export function createParafalModel(): WeaponViewmodelRig {
  const root = new THREE.Group();
  root.name = 'Parafal';
  const steel = new THREE.MeshStandardMaterial({ color: 0x202225, metalness: 0.72, roughness: 0.4 });
  const edge = new THREE.MeshStandardMaterial({ color: 0x292c2f, metalness: 0.82, roughness: 0.32 });
  const polymer = new THREE.MeshStandardMaterial({ color: 0x181a1c, metalness: 0.12, roughness: 0.73 });
  const recess = new THREE.MeshStandardMaterial({ color: 0x08090a, roughness: 0.9 });
  const slideOrBolt = new THREE.Group();
  const magazine = new THREE.Group();
  const muzzlePoint = new THREE.Object3D();
  const muzzleFlashGroup = new THREE.Group();

  const box = (w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material, parent: THREE.Object3D = root) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const rod = (a: THREE.Vector3, b: THREE.Vector3, radius: number, material: THREE.Material, parent: THREE.Object3D = root) => {
    const vector = b.clone().sub(a);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, vector.length(), 12), material);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vector.normalize());
    parent.add(mesh);
    return mesh;
  };
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

  box(0.072, 0.088, 0.29, 0, 0, 0, steel);
  const cover = rod(v(0, 0.043, 0.14), v(0, 0.043, -0.15), 0.034, steel);
  cover.scale.z = 1;
  box(0.074, 0.012, 0.27, 0, -0.037, 0.0, edge);
  box(0.009, 0.031, 0.09, 0.039, 0.02, -0.065, recess);
  box(0.011, 0.021, 0.077, 0.04, 0.022, -0.067, edge, slideOrBolt);
  rod(v(-0.036, 0.018, -0.035), v(-0.068, 0.018, -0.035), 0.009, steel, slideOrBolt);
  box(0.023, 0.019, 0.045, -0.069, 0.018, -0.025, polymer, slideOrBolt);
  root.add(slideOrBolt);

  // Open tubular stock, straight magazine and three handguard vents match the reference silhouette.
  box(0.087, 0.088, 0.04, 0, -0.005, 0.165, steel);
  rod(v(-0.032, 0.038, 0.18), v(-0.032, 0.03, 0.48), 0.012, steel);
  rod(v(-0.032, -0.095, 0.47), v(-0.032, -0.014, 0.235), 0.012, steel);
  rod(v(-0.032, 0.03, 0.48), v(-0.032, -0.095, 0.47), 0.013, edge);
  rod(v(-0.032, -0.004, 0.215), v(-0.032, -0.004, 0.4), 0.009, steel);
  const butt = box(0.038, 0.15, 0.024, -0.032, -0.033, 0.485, polymer);
  butt.rotation.x = -0.08;

  const grip = box(0.054, 0.126, 0.066, 0, -0.11, 0.066, polymer);
  grip.rotation.x = -0.43;
  const triggerGuard = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.0045, 6, 18), steel);
  triggerGuard.rotation.y = Math.PI / 2;
  triggerGuard.position.set(0, -0.069, -0.006);
  root.add(triggerGuard);
  box(0.009, 0.03, 0.009, 0, -0.062, 0, steel).rotation.x = -0.35;

  magazine.position.set(0, -0.09, -0.08);
  box(0.057, 0.145, 0.095, 0, -0.025, 0, steel, magazine);
  box(0.062, 0.009, 0.098, 0, -0.098, 0, edge, magazine);
  for (const side of [-1, 1]) {
    for (const z of [-0.031, 0.0, 0.031]) box(0.003, 0.123, 0.004, side * 0.03, -0.025, z, edge, magazine);
    for (const z of [-0.095, 0.025, 0.1]) {
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.003, 10), edge);
      pin.rotation.z = Math.PI / 2;
      pin.position.set(side * 0.038, -0.019, z);
      root.add(pin);
    }
  }
  root.add(magazine);

  box(0.083, 0.076, 0.29, 0, 0.005, -0.31, polymer);
  box(0.086, 0.009, 0.28, 0, -0.033, -0.31, edge);
  rod(v(0, 0.038, -0.165), v(0, 0.038, -0.52), 0.012, steel);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const vent = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6), recess);
      vent.scale.set(0.003, 0.006, 0.017);
      vent.position.set(side * 0.042, 0.017, -0.285 - i * 0.049);
      root.add(vent);
    }
  }
  box(0.087, 0.09, 0.022, 0, 0.004, -0.465, steel);
  rod(v(0, 0.0, -0.45), v(0, 0.0, -0.69), 0.014, steel);
  rod(v(0, 0.0, -0.66), v(0, 0.0, -0.75), 0.02, steel);
  for (let i = 0; i < 4; i++) {
    box(0.003, 0.007, 0.011, 0.0202, 0.002, -0.69 - i * 0.014, recess);
    box(0.003, 0.007, 0.011, -0.0202, 0.002, -0.69 - i * 0.014, recess);
  }
  const aperture = (z: number, size: number) => {
    const sight = new THREE.Mesh(new THREE.TorusGeometry(size, 0.004, 8, 18), steel);
    sight.position.set(0, 0.075, z);
    root.add(sight);
    box(0.018, 0.03, 0.022, 0, 0.055, z, steel);
  };
  aperture(0.112, 0.012);
  aperture(-0.488, 0.015);
  box(0.004, 0.018, 0.006, 0, 0.07, -0.488, edge);

  const scope = new THREE.Group();
  scope.name = 'parafal-scope';
  scope.userData.zoom = 3;
  const scopeMetal = new THREE.MeshStandardMaterial({ color: 0x141618, metalness: 0.55, roughness: 0.42 });
  box(0.058, 0.018, 0.2, 0, 0.073, 0.012, scopeMetal, scope);
  for (const z of [-0.047, 0.08]) {
    box(0.043, 0.035, 0.021, 0, 0.095, z, scopeMetal, scope);
    const mount = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.005, 8, 24), scopeMetal);
    mount.position.set(0, 0.137, z);
    scope.add(mount);
  }
  rod(v(0, 0.137, -0.12), v(0, 0.137, 0.14), 0.022, scopeMetal, scope);
  rod(v(0, 0.137, -0.165), v(0, 0.137, -0.115), 0.034, scopeMetal, scope);
  rod(v(0, 0.137, 0.13), v(0, 0.137, 0.176), 0.029, scopeMetal, scope);
  rod(v(0, 0.155, -0.013), v(0, 0.178, -0.013), 0.014, scopeMetal, scope);
  rod(v(0.018, 0.137, -0.013), v(0.038, 0.137, -0.013), 0.012, scopeMetal, scope);
  const glass = new THREE.MeshStandardMaterial({ color: 0x0c191b, roughness: 0.1, metalness: 0.25, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
  for (const [z, radius] of [[0.178, 0.024], [-0.167, 0.029]]) {
    const lens = new THREE.Mesh(new THREE.CircleGeometry(radius, 28), glass);
    lens.name = 'scope-lens';
    lens.position.set(0, 0.137, z);
    scope.add(lens);
  }
  root.add(scope);

  const flashMat = new THREE.MeshBasicMaterial({ color: 0xffd6a0, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending });
  const flash = new THREE.Mesh(new THREE.ConeGeometry(0.033, 0.13, 7), flashMat);
  flash.rotation.x = -Math.PI / 2;
  flash.position.z = -0.055;
  muzzleFlashGroup.add(flash);
  muzzleFlashGroup.visible = false;
  muzzlePoint.position.set(0, 0, -0.755);
  muzzlePoint.add(muzzleFlashGroup);
  root.add(muzzlePoint);
  applyBlackWeaponFinish(root);

  return {
    root, slideOrBolt, magazine, muzzlePoint, muzzleFlashGroup,
    hipPosition: v(0.24, -0.25, -0.5),
    adsPosition: v(0, -0.137, -0.32),
  };
}