import * as THREE from 'three';
import type { WeaponViewmodelRig } from './weaponModels';
import { applyBlackWeaponFinish } from './weaponFinish';

export function createFalModel(): WeaponViewmodelRig {
  const root = new THREE.Group();
  root.name = 'G3';
  const steel = new THREE.MeshStandardMaterial({ color: 0x232629, metalness: 0.7, roughness: 0.43 });
  const edge = new THREE.MeshStandardMaterial({ color: 0x292c2f, metalness: 0.78, roughness: 0.36 });
  const polymer = new THREE.MeshStandardMaterial({ color: 0x1e2121, metalness: 0.08, roughness: 0.78 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x111414, roughness: 0.92 });
  const recess = new THREE.MeshStandardMaterial({ color: 0x090b0c, roughness: 0.88 });
  const slideOrBolt = new THREE.Group();
  const magazine = new THREE.Group();
  const muzzlePoint = new THREE.Object3D();
  const muzzleFlashGroup = new THREE.Group();
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

  const box = (w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material, parent: THREE.Object3D = root) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const rod = (a: THREE.Vector3, b: THREE.Vector3, radius: number, material: THREE.Material, parent: THREE.Object3D = root) => {
    const direction = b.clone().sub(a);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), 12), material);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(v(0, 1, 0), direction.normalize());
    parent.add(mesh);
    return mesh;
  };
  // Side profiles are extruded across the game model, keeping the fixed-stock silhouette distinct from the Parafal.
  const profile = (shape: THREE.Shape, width: number, material: THREE.Material, name: string) => {
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: width, steps: 1, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 8 });
    geometry.translate(0, 0, -width / 2);
    geometry.rotateY(-Math.PI / 2);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    root.add(mesh);
    return mesh;
  };

  const stockShape = new THREE.Shape();
  stockShape.moveTo(0.135, 0.036);
  stockShape.lineTo(0.17, 0.013);
  stockShape.quadraticCurveTo(0.195, -0.016, 0.238, -0.016);
  stockShape.lineTo(0.493, -0.011);
  stockShape.lineTo(0.503, -0.148);
  stockShape.lineTo(0.48, -0.151);
  stockShape.lineTo(0.193, -0.055);
  stockShape.quadraticCurveTo(0.16, -0.045, 0.135, -0.039);
  stockShape.closePath();
  profile(stockShape, 0.061, polymer, 'fixed-stock');
  const buttPlate = box(0.071, 0.145, 0.016, 0, -0.08, 0.505, rubber);
  buttPlate.rotation.x = 0.055;
  for (const side of [-1, 1]) {
    for (const y of [-0.052, -0.105]) {
      rod(v(side * 0.032, y, 0.473), v(side * 0.037, y, 0.473), 0.0045, edge);
    }
  }

  box(0.072, 0.084, 0.29, 0, 0, 0, steel);
  rod(v(0, 0.037, 0.145), v(0, 0.037, -0.15), 0.031, steel);
  box(0.075, 0.009, 0.27, 0, -0.037, 0, edge);
  box(0.008, 0.026, 0.08, 0.039, 0.014, -0.071, recess);
  box(0.009, 0.02, 0.072, 0.04, 0.016, -0.073, edge, slideOrBolt);
  rod(v(-0.038, 0.016, -0.044), v(-0.066, 0.016, -0.044), 0.007, steel, slideOrBolt);
  box(0.023, 0.019, 0.04, -0.068, 0.016, -0.032, polymer, slideOrBolt);
  root.add(slideOrBolt);
  for (const side of [-1, 1]) {
    for (const z of [-0.11, 0.04, 0.117]) rod(v(side * 0.036, -0.018, z), v(side * 0.04, -0.018, z), 0.0045, edge);
  }

  const gripShape = new THREE.Shape();
  gripShape.moveTo(0.035, -0.036);
  gripShape.lineTo(0.088, -0.038);
  gripShape.quadraticCurveTo(0.08, -0.069, 0.099, -0.115);
  gripShape.lineTo(0.12, -0.145);
  gripShape.quadraticCurveTo(0.104, -0.162, 0.073, -0.163);
  gripShape.lineTo(0.033, -0.116);
  gripShape.lineTo(0.02, -0.073);
  gripShape.closePath();
  profile(gripShape, 0.049, polymer, 'pistol-grip');
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.029, 0.0035, 6, 20), steel);
  guard.rotation.y = Math.PI / 2;
  guard.position.set(0, -0.066, -0.008);
  root.add(guard);
  box(0.009, 0.027, 0.007, 0, -0.059, -0.005, steel).rotation.x = -0.3;
  rod(v(-0.038, -0.016, 0.051), v(-0.043, -0.016, 0.051), 0.008, edge);

  magazine.position.set(0, -0.09, -0.082);
  box(0.055, 0.147, 0.094, 0, -0.027, 0, steel, magazine).name = 'straight-magazine';
  box(0.06, 0.008, 0.098, 0, -0.103, 0, edge, magazine);
  for (const side of [-1, 1]) {
    for (const z of [-0.031, 0, 0.031]) box(0.0025, 0.127, 0.004, side * 0.029, -0.03, z, edge, magazine);
    for (let i = 0; i < 4; i++) box(0.003, 0.009, 0.016, side * 0.029, 0.008 - i * 0.028, -0.02, recess, magazine);
  }
  root.add(magazine);

  const handguardShape = new THREE.Shape();
  handguardShape.moveTo(-0.158, 0.049);
  handguardShape.lineTo(-0.552, 0.043);
  handguardShape.lineTo(-0.552, -0.025);
  handguardShape.lineTo(-0.175, -0.032);
  handguardShape.quadraticCurveTo(-0.158, -0.03, -0.158, -0.014);
  handguardShape.closePath();
  profile(handguardShape, 0.079, polymer, 'long-handguard');
  rod(v(0, 0.044, -0.151), v(0, 0.044, -0.568), 0.009, steel);
  box(0.083, 0.008, 0.38, 0, -0.029, -0.356, steel);
  for (const side of [-1, 1]) rod(v(side * 0.041, -0.012, -0.255), v(side * 0.044, -0.012, -0.255), 0.005, edge);
  box(0.074, 0.071, 0.02, 0, 0.007, -0.566, steel);
  rod(v(0, 0.002, -0.55), v(0, 0.002, -0.785), 0.012, steel);
  rod(v(0, 0.002, -0.756), v(0, 0.002, -0.808), 0.018, steel);
  for (let i = 0; i < 3; i++) {
    box(0.002, 0.006, 0.009, 0.0185, 0.002, -0.77 - i * 0.013, recess);
    box(0.002, 0.006, 0.009, -0.0185, 0.002, -0.77 - i * 0.013, recess);
  }
  const sight = (z: number, radius: number) => {
    box(0.018, 0.032, 0.019, 0, 0.052, z, steel);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.0035, 8, 18), steel);
    ring.position.set(0, 0.075, z);
    root.add(ring);
  };
  sight(0.108, 0.011);
  sight(-0.577, 0.015);
  box(0.004, 0.019, 0.005, 0, 0.069, -0.577, edge);

  const flashMaterial = new THREE.MeshBasicMaterial({ color: 0xffd7a0, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending });
  const flash = new THREE.Mesh(new THREE.ConeGeometry(0.033, 0.135, 7), flashMaterial);
  flash.rotation.x = -Math.PI / 2;
  flash.position.z = -0.06;
  muzzleFlashGroup.add(flash);
  muzzleFlashGroup.visible = false;
  muzzlePoint.position.set(0, 0.002, -0.815);
  muzzlePoint.add(muzzleFlashGroup);
  root.add(muzzlePoint);
  applyBlackWeaponFinish(root);

  return {
    root, slideOrBolt, magazine, muzzlePoint, muzzleFlashGroup,
    hipPosition: v(0.205, -0.195, -0.36),
    adsPosition: v(0, -0.075, -0.32),
  };
}