import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createEnemyUnitMesh, type EnemyMeshRig } from './arenaBuilder';
import { createWeaponViewmodel } from './weaponModels';
import { TEAMS, type TeamId, type WeaponId } from '../types/game';

export const CORPSE_LIFETIME_MS = 15000;
export const CORPSE_FALL_MS = 750;

export interface CorpseSpawn {
  id: string;
  position: THREE.Vector3;
  yaw: number;
  weapon: WeaponId;
  team?: TeamId;
  rig?: EnemyMeshRig;
  ageMs?: number;
}

interface DroppedGear {
  group: THREE.Group;
  destination: THREE.Vector3;
  rotation: THREE.Quaternion;
  lift: number;
}

interface CorpseEntry {
  id: string;
  bornAt: number;
  root: THREE.Group;
  bodyPivot: THREE.Group;
  body: THREE.Group;
  restHeight: number;
  fallDirection: number;
  yawRotation: THREE.Quaternion;
  groundRotation: THREE.Quaternion;
  gear: DroppedGear[];
  batched: boolean;
}

function batchSettledModel(root: THREE.Group) {
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const oldGeometries = new Set<THREE.BufferGeometry>();
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh) || Array.isArray(object.material)) return;
    oldGeometries.add(object.geometry);
    const geometry = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone();
    geometry.applyMatrix4(object.matrixWorld).applyMatrix4(inverse);
    const parts = batches.get(object.material) || [];
    parts.push(geometry);
    batches.set(object.material, parts);
  });
  const meshes: THREE.Mesh[] = [];
  batches.forEach((parts, material) => {
    const merged = mergeGeometries(parts);
    parts.forEach(part => part.dispose());
    if (!merged) return;
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = mesh.receiveShadow = true;
    meshes.push(mesh);
  });
  root.clear();
  root.add(...meshes);
  oldGeometries.forEach(geometry => geometry.dispose());
}

function disposeObject(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse(object => {
    if (object instanceof THREE.Mesh) {
      geometries.add(object.geometry);
      (Array.isArray(object.material) ? object.material : [object.material]).forEach(material => materials.add(material));
    } else if (object instanceof THREE.Sprite) materials.add(object.material);
  });
  materials.forEach(material => {
    Object.values(material).forEach(value => { if (value instanceof THREE.Texture) textures.add(value); });
    material.dispose();
  });
  geometries.forEach(geometry => geometry.dispose());
  textures.forEach(texture => texture.dispose());
  root.removeFromParent();
}

export class CorpseManager {
  private entries = new Map<string, CorpseEntry>();
  private seen = new Set<string>();
  private scene: THREE.Scene;
  private groundAt: (x: number, z: number) => number;
  private resolve: (position: THREE.Vector3, radius: number) => void;
  private clock: () => number;

  constructor(scene: THREE.Scene, groundAt: (x: number, z: number) => number, resolve: (position: THREE.Vector3, radius: number) => void = () => {}, clock = () => performance.now()) {
    this.scene = scene;
    this.groundAt = groundAt;
    this.resolve = resolve;
    this.clock = clock;
  }

  public has(id: string) { return this.seen.has(id); }

  private groundRotation(position: THREE.Vector3, yaw: number) {
    const normal = new THREE.Vector3(
      -(this.groundAt(position.x + 0.1, position.z) - this.groundAt(position.x - 0.1, position.z)) / 0.2,
      1,
      -(this.groundAt(position.x, position.z + 0.1) - this.groundAt(position.x, position.z - 0.1)) / 0.2,
    ).normalize();
    const alignment = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
    return alignment.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw));
  }

  public spawn(options: CorpseSpawn) {
    const age = Math.max(0, options.ageMs || 0);
    if (this.seen.has(options.id) || age >= CORPSE_LIFETIME_MS) return false;
    this.seen.add(options.id);
    const rig = options.rig || createEnemyUnitMesh(options.id, 'operator_pvp', undefined, options.team ? TEAMS[options.team].colorHex : undefined, options.weapon, options.team);
    const body = rig.root;
    const heldWeapon = body.getObjectByName('held-weapon');
    for (const item of [rig.hpBarGroup, rig.laserBeam, heldWeapon]) if (item) disposeObject(item);
    body.removeFromParent();
    body.visible = true;
    body.scale.set(1, 1, 1);
    body.rotation.set(0, 0, 0);
    body.position.set(0, -0.98, 0);
    rig.torsoMesh.position.y = 1.26;
    rig.torsoMesh.rotation.set(0, 0, 0);
    rig.leftLegPivot.rotation.set(0.12, 0, 0.1);
    rig.rightLegPivot.rotation.set(-0.14, 0, -0.1);
    rig.leftArmPivot.rotation.set(0.1, 0, 0.22);
    rig.weaponArmPivot.rotation.set(-1.2, 0, -0.22);
    body.traverse(object => {
      object.userData = { isCorpse: true };
      if (object instanceof THREE.Mesh) object.castShadow = object.receiveShadow = true;
    });

    const root = new THREE.Group();
    root.name = 'fallen-character';
    root.userData.deathId = options.id;
    const bodyPivot = new THREE.Group();
    bodyPivot.add(body);
    let hash = 0;
    for (const char of options.id) hash = (hash * 31 + char.charCodeAt(0)) | 0;
    const fallDirection = hash & 1 ? 1 : -1;
    bodyPivot.rotation.x = fallDirection * Math.PI / 2;
    const bounds = new THREE.Box3().setFromObject(bodyPivot);
    const restHeight = -bounds.min.y + 0.045;
    bodyPivot.rotation.x = 0;
    bodyPivot.position.y = 0.98;
    root.add(bodyPivot);
    root.position.copy(options.position);
    this.resolve(root.position, 1.05);
    root.position.y = this.groundAt(root.position.x, root.position.z);
    this.scene.add(root);

    const yawRotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), options.yaw);
    const groundRotation = this.groundRotation(root.position, options.yaw);
    const gear = this.createGear(options.weapon, root.position, options.yaw);
    const entry: CorpseEntry = { id: options.id, bornAt: this.clock() - age, root, bodyPivot, body, restHeight, fallDirection, yawRotation, groundRotation, gear, batched: false };
    this.entries.set(options.id, entry);
    this.update(this.clock());
    return true;
  }

  private createGear(weapon: WeaponId, origin: THREE.Vector3, yaw: number): DroppedGear[] {
    const rig = createWeaponViewmodel(weapon);
    disposeObject(rig.muzzleFlashGroup);
    const effects: THREE.Object3D[] = [];
    rig.root.traverse(object => {
      if (object instanceof THREE.Mesh && object.geometry instanceof THREE.CylinderGeometry && object.geometry.parameters.height > 2) effects.push(object);
    });
    effects.forEach(disposeObject);
    rig.root.position.set(0, 0, 0);
    rig.root.rotation.set(0, 0, Math.PI / 2);
    rig.root.scale.setScalar(0.9);
    rig.root.name = 'dropped-weapon';
    const vest = new THREE.Group();
    vest.name = 'dropped-vest';
    const armor = new THREE.MeshStandardMaterial({ color: 0x15181a, roughness: 0.8, metalness: 0.12 });
    vest.add(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.68), armor));
    for (const x of [-0.18, 0.18]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.22), armor);
      strap.position.set(x, 0, -0.39);
      vest.add(strap);
    }
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.055, 0.4), armor);
    plate.position.y = 0.09;
    vest.add(plate);
    const ammo = new THREE.Group();
    ammo.name = 'dropped-ammo';
    const magazineMaterial = new THREE.MeshStandardMaterial({ color: 0x242627, metalness: 0.65, roughness: 0.4 });
    for (const x of [-0.075, 0.075]) {
      const magazine = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.055, 0.22), magazineMaterial);
      magazine.position.x = x;
      ammo.add(magazine);
    }

    return [rig.root, vest, ammo].map((item, index) => {
      const offsets = [[1.35, 0.3], [-1.05, -0.2], [0.9, -0.8]];
      const group = new THREE.Group();
      group.name = item.name;
      group.userData.isDroppedEquipment = true;
      group.add(item);
      const bounds = new THREE.Box3().setFromObject(item);
      item.position.y = -bounds.min.y + 0.035;
      const [right, forward] = offsets[index];
      const destination = new THREE.Vector3(origin.x + right * Math.cos(yaw) + forward * Math.sin(yaw), 0, origin.z - right * Math.sin(yaw) + forward * Math.cos(yaw));
      this.resolve(destination, index === 0 ? 0.7 : 0.4);
      destination.y = this.groundAt(destination.x, destination.z);
      const rotation = this.groundRotation(destination, yaw + (index - 1) * 0.55);
      group.position.copy(destination);
      group.quaternion.copy(rotation);
      group.traverse(object => { if (object instanceof THREE.Mesh) object.castShadow = object.receiveShadow = true; });
      this.scene.add(group);
      return { group, destination, rotation, lift: 0.65 + index * 0.12 };
    });
  }

  public update(now = this.clock()) {
    for (const [id, entry] of this.entries) {
      const age = now - entry.bornAt;
      if (age >= CORPSE_LIFETIME_MS) {
        disposeObject(entry.root);
        entry.gear.forEach(item => disposeObject(item.group));
        this.entries.delete(id);
        continue;
      }
      const fraction = Math.min(1, Math.max(0, age / CORPSE_FALL_MS));
      const ease = 1 - Math.pow(1 - fraction, 3);
      entry.bodyPivot.rotation.x = entry.fallDirection * Math.PI / 2 * ease;
      entry.bodyPivot.position.y = THREE.MathUtils.lerp(0.98, entry.restHeight, ease);
      entry.root.quaternion.copy(entry.yawRotation).slerp(entry.groundRotation, ease);
      entry.gear.forEach((item, index) => {
        const drop = Math.min(1, Math.max(0, (age - index * 45) / 620));
        item.group.position.copy(item.destination);
        item.group.position.y += (1 - drop) * item.lift + Math.sin(drop * Math.PI) * 0.25;
        item.group.quaternion.copy(item.rotation);
        item.group.rotateY((1 - drop) * 0.45);
      });
      // Once settled, each material becomes one draw call for the remainder of the 15-second lifetime.
      if (age >= CORPSE_FALL_MS && !entry.batched) {
        batchSettledModel(entry.body);
        entry.gear.forEach(item => batchSettledModel(item.group));
        entry.batched = true;
      }
    }
  }

  public getStatus(now = this.clock()) {
    return {
      count: this.entries.size,
      equipmentCount: this.entries.size * 3,
      bodies: [...this.entries.values()].map(entry => ({ id: entry.id, remainingMs: Math.max(0, CORPSE_LIFETIME_MS - (now - entry.bornAt)), position: entry.root.position.toArray(), fallen: now - entry.bornAt >= CORPSE_FALL_MS })),
    };
  }

  public clear() {
    for (const entry of this.entries.values()) {
      disposeObject(entry.root);
      entry.gear.forEach(item => disposeObject(item.group));
    }
    this.entries.clear();
    this.seen.clear();
  }
}