import * as THREE from 'three';
import type { ArenaBuildResult, ArenaCollider, SupplyItemType, SupplyStation } from './arenaBuilder';
import { createMapRandom } from './mapConfig';

export function buildOriginalArena(): ArenaBuildResult {
  const random = createMapRandom(1405);
  const arenaGroup = new THREE.Group();
  arenaGroup.name = 'Arena original';
  const colliders: ArenaCollider[] = [];
  const raycastTargets: THREE.Object3D[] = [];
  const supplyStations: SupplyStation[] = [];
  const arenaPointLights: THREE.PointLight[] = [];

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#606869';
  context.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26000; i++) {
    context.fillStyle = random() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
    context.fillRect(random() * 512, random() * 512, 2, 2);
  }
  context.strokeStyle = '#384447';
  context.lineWidth = 3;
  context.strokeRect(2, 2, 508, 508);
  context.strokeStyle = '#9aafa6';
  context.lineWidth = 1;
  context.strokeRect(7, 7, 498, 498);
  const floorTexture = new THREE.CanvasTexture(canvas);
  floorTexture.colorSpace = THREE.SRGBColorSpace;
  floorTexture.wrapS = floorTexture.wrapT = THREE.RepeatWrapping;
  floorTexture.repeat.set(30, 30);
  floorTexture.anisotropy = 8;
  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = normalCanvas.height = 128;
  const normalContext = normalCanvas.getContext('2d')!;
  normalContext.fillStyle = '#8080ff';
  normalContext.fillRect(0, 0, 128, 128);
  const normalMapTex = new THREE.CanvasTexture(normalCanvas);
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTexture, roughness: 0.72, metalness: 0.08 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x4e5c61, roughness: 0.7, metalness: 0.18 });
  const coverMat = new THREE.MeshStandardMaterial({ color: 0x667174, roughness: 0.56, metalness: 0.35 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xa99873, roughness: 0.65 });
  const cyan = new THREE.MeshBasicMaterial({ color: 0x93c5c4 });
  const amber = new THREE.MeshBasicMaterial({ color: 0xe4b17c });
  const steel = new THREE.MeshStandardMaterial({ color: 0x263136, roughness: 0.44, metalness: 0.65 });
  const pbrMaterials = [floorMat, wallMat, coverMat, steel];

  const block = (x: number, z: number, width: number, height: number, depth: number, material: THREE.Material, trim = false) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.set(x, height / 2, z);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.isEnvironment = true;
    arenaGroup.add(mesh);
    raycastTargets.push(mesh);
    colliders.push({ minX: x - width / 2, maxX: x + width / 2, minZ: z - depth / 2, maxZ: z + depth / 2, height, mesh });
    if (trim) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(width + 0.03, 0.08, depth + 0.03), amber);
      stripe.position.set(x, height - 0.18, z);
      arenaGroup.add(stripe);
      for (const direction of [-1, 1]) {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.1, height, depth + 0.05), steel);
        frame.position.set(x + direction * (width / 2 - 0.15), height / 2, z);
        arenaGroup.add(frame);
      }
    }
    return mesh;
  };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(164, 164), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.userData.isEnvironment = true;
  arenaGroup.add(floor);
  raycastTargets.push(floor);
  block(0, -78, 158, 8, 2, wallMat);
  block(0, 78, 158, 8, 2, wallMat);
  block(-78, 0, 2, 8, 158, wallMat);
  block(78, 0, 2, 8, 158, wallMat);

  for (const x of [-8.5, 8.5]) for (const z of [-6, 6]) block(x, z, 4.8, 2.4, 1.4, coverMat, true);
  for (const x of [-15, 15]) for (const z of [-15, 15]) block(x, z, 3.2, 6.2, 3.2, wallMat, true);
  for (const z of [-14, 14]) block(0, z, 6.5, 2.1, 1.2, coverMat, true);
  for (const x of [-18, 18]) block(x, 0, 1.3, 2.3, 6.5, coverMat, true);
  for (const x of [-28, 28]) for (const z of [-26, 26]) block(x, z, 6, 2.8, 1.8, coverMat, true);
  for (const x of [-48, 48]) for (const z of [-44, 44]) block(x, z, 4.2, 6.5, 4.2, wallMat, true);
  for (const z of [-49, 49]) for (const x of [-25, 25]) block(x, z, 8, 2.6, 1.8, coverMat, true);
  for (const z of [-55, -25, 5, 35, 65]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(154, 0.4, 0.6), steel);
    beam.position.set(0, 8, z);
    const led = new THREE.Mesh(new THREE.BoxGeometry(28, 0.09, 0.14), cyan);
    led.position.set(0, 7.7, z);
    arenaGroup.add(beam, led);
  }
  for (const x of [-55, 55]) {
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 148), trimMat);
    lane.rotation.x = -Math.PI / 2;
    lane.position.set(x, 0.015, 0);
    arenaGroup.add(lane);
  }
  for (const z of [-35, 0, 35]) {
    const light = new THREE.PointLight(0xe6eefa, 26, 40, 2);
    light.position.set(0, 7, z);
    arenaGroup.add(light);
    arenaPointLights.push(light);
  }
  const colors = { ammo: 0xe7ae54, medkit: 0x65bd91, vest: 0x70b9ed };
  const points: [number, number, SupplyItemType][] = [
    [-11, 0, 'ammo'], [11, 0, 'ammo'], [0, 22, 'medkit'], [0, -22, 'medkit'],
    [-10, 20, 'vest'], [10, -20, 'vest'], [-36, 0, 'medkit'], [36, 0, 'ammo'],
    [-35, 30, 'ammo'], [35, -30, 'medkit'], [-22, -35, 'vest'], [22, 35, 'vest'],
    [-55, 50, 'medkit'], [55, -50, 'medkit'], [0, 60, 'ammo'], [0, -60, 'ammo'],
    [-55, -35, 'vest'], [55, 35, 'vest'],
  ];
  points.forEach(([x, z, type], index) => {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const core = new THREE.Group();
    core.name = 'floatingCore';
    core.position.y = 1;
    core.add(new THREE.Mesh(new THREE.BoxGeometry(0.7, type === 'vest' ? 0.7 : 0.45, 0.4), new THREE.MeshStandardMaterial({ color: type === 'medkit' ? 0xe9e2d2 : 0x263b41, roughness: 0.6 })));
    const markMaterial = new THREE.MeshBasicMaterial({ color: colors[type] });
    core.add(new THREE.Mesh(new THREE.BoxGeometry(type === 'medkit' ? 0.1 : 0.4, 0.3, 0.42), markMaterial));
    if (type === 'medkit') core.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.43), markMaterial));
    const pad = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.83, 24), new THREE.MeshBasicMaterial({ color: colors[type], side: THREE.DoubleSide }));
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.025;
    group.add(core, pad);
    arenaGroup.add(group);
    supplyStations.push({ id: `arena-${type}-${index}`, type, position: group.position.clone(), meshGroup: group, cooldownSec: 0 });
  });
  arenaGroup.updateMatrixWorld(true);
  return { arenaGroup, colliders, raycastTargets, supplyStations, arenaPointLights, pbrMaterials, normalMapTex };
}