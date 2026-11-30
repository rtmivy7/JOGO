import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ArenaBuildResult, ArenaCollider, SupplyItemType, SupplyStation } from './arenaBuilder';
import { createMapRandom, MAP_HALF_SIZE, getGroundHeight } from './mapConfig';
import { loadSurfaceTexture } from './materials';
import { createChristLandmark } from './christLandmark';

export function buildFavelaArena(): ArenaBuildResult {
  const random = createMapRandom();
  const ground = (x: number, z: number) => getGroundHeight('favela', x, z);
  const arenaGroup = new THREE.Group();
  arenaGroup.name = 'Morro do Sol';
  const architecture = new THREE.Group();
  arenaGroup.add(architecture);
  const colliders: ArenaCollider[] = [];
  const raycastTargets: THREE.Object3D[] = [];
  const supplyStations: SupplyStation[] = [];
  const arenaPointLights: THREE.PointLight[] = [];

  const texture = (paint: (ctx: CanvasRenderingContext2D, size: number) => void, size = 512) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    paint(canvas.getContext('2d')!, size);
    const result = new THREE.CanvasTexture(canvas);
    result.colorSpace = THREE.SRGBColorSpace;
    result.wrapS = result.wrapT = THREE.RepeatWrapping;
    result.anisotropy = 4;
    return result;
  };
  const brickTexture = texture((ctx, size) => {
    ctx.fillStyle = '#82745f';
    ctx.fillRect(0, 0, size, size);
    for (let row = 0; row < 16; row++) {
      for (let column = -1; column < 8; column++) {
        const x = column * 76 + (row % 2) * 38;
        ctx.fillStyle = `hsl(${14 + random() * 9} 39% ${36 + random() * 14}%)`;
        ctx.fillRect(x + 2, row * 32 + 2, 72, 28);
        ctx.fillStyle = 'rgba(35,23,17,0.09)';
        for (let groove = 0; groove < 5; groove++) ctx.fillRect(x + 4, row * 32 + 5 + groove * 4, 68, 1);
      }
    }
    for (let i = 0; i < 9000; i++) {
      ctx.fillStyle = random() > 0.5 ? 'rgba(235,205,160,0.08)' : 'rgba(20,16,10,0.1)';
      ctx.fillRect(random() * size, random() * size, 2, 2);
    }
  });
  brickTexture.repeat.set(1, 1);
  const plasterTexture = texture((ctx, size) => {
    ctx.fillStyle = '#d6d0c3';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 12000; i++) {
      ctx.fillStyle = random() > 0.5 ? 'rgba(20,17,10,0.08)' : 'rgba(255,255,255,0.18)';
      ctx.fillRect(random() * size, random() * size, 1 + random() * 3, 1 + random() * 3);
    }
    for (let i = 0; i < 45; i++) {
      ctx.fillStyle = 'rgba(67,62,44,0.06)';
      ctx.fillRect(random() * size, random() * size, 1 + random() * 5, 20 + random() * 110);
    }
  });
  const groundTexture = texture((ctx, size) => {
    ctx.fillStyle = '#726e64';
    ctx.fillRect(0, 0, size, size);
    for (let row = 0; row < 16; row++) {
      for (let col = -1; col < 10; col++) {
        ctx.fillStyle = `hsl(34 8% ${40 + random() * 15}%)`;
        ctx.fillRect(col * 57 + (row % 2) * 28 + 1, row * 32 + 1, 54, 29);
      }
    }
    for (let i = 0; i < 8000; i++) {
      ctx.fillStyle = random() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(random() * size, random() * size, 2, 2);
    }
  });
  groundTexture.repeat.set(41, 41);
  const normalMapTex = texture((ctx, size) => {
    ctx.fillStyle = 'rgb(128,128,255)';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 14000; i++) {
      ctx.fillStyle = `rgb(${120 + Math.floor(random() * 16)},${120 + Math.floor(random() * 16)},254)`;
      ctx.fillRect(random() * size, random() * size, 2, 2);
    }
  }, 256);
  normalMapTex.colorSpace = THREE.NoColorSpace;
  const material = (color: number, map?: THREE.Texture, roughness = 0.88) => new THREE.MeshStandardMaterial({ color, map: map ?? null, roughness, metalness: 0.02 });
  const brick = material(0xffffff, loadSurfaceTexture('/textures/brick-color.jpg', brickTexture, [1, 1], true));
  const plaster = [0xe4c594, 0x9abdc3, 0xb4c8ae, 0xd58c6e, 0xd7b85c, 0xc9c1b3, 0x6fa6ad].map(color => material(color, plasterTexture));
  const concrete = material(0x9c9689, plasterTexture);
  const street = material(0xffffff, loadSurfaceTexture('/textures/cobble-color.jpg', groundTexture, [41, 41], true));
  street.roughnessMap = loadSurfaceTexture('/textures/cobble-rough.jpg', groundTexture, [41, 41]);
  const dark = material(0x363d3d);
  const blueTank = material(0x234b6f, undefined, 0.6);
  const windowGlass = material(0x2d454b, undefined, 0.42);
  const windowFrame = material(0xa99f83);
  const door = material(0x475d5b);
  const terracotta = material(0xb16e4b);
  const leaves = material(0x49724b);
  const trunk = material(0x69513b);
  const pbrMaterials = [brick, ...plaster, concrete, street, dark, blueTank];
  for (const mat of [brick, ...plaster, concrete, street]) {
    mat.normalMap = normalMapTex;
    mat.normalScale.set(0.12, 0.12);
    mat.userData.normalMap = normalMapTex;
  }

  brick.normalMap = loadSurfaceTexture('/textures/brick-normal.jpg', normalMapTex, [1, 1]);
  brick.normalScale.set(0.5, 0.5);
  brick.userData.normalMap = brick.normalMap;
  street.normalMap = loadSurfaceTexture('/textures/cobble-normal.jpg', normalMapTex, [41, 41]);
  street.normalScale.set(0.5, 0.5);
  street.userData.normalMap = street.normalMap;

  const cubeGeo = new THREE.BoxGeometry(1, 1, 1);
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, mat: THREE.Material, solid = false) => {
    const mesh = new THREE.Mesh(cubeGeo, mat);
    mesh.position.set(x, y + h / 2, z);
    mesh.scale.set(w, h, d);
    mesh.receiveShadow = true;
    mesh.castShadow = h > 0.3;
    architecture.add(mesh);
    if (solid) {
      colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, height: y + h, mesh });
      mesh.userData.isEnvironment = true;
      raycastTargets.push(mesh);
    }
    return mesh;
  };
  const shape = (geometry: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    architecture.add(mesh);
    return mesh;
  };
  const cable = (a: THREE.Vector3, b: THREE.Vector3, sag = 1) => {
    a.y += ground(a.x, a.z);
    b.y += ground(b.x, b.z);
    const middle = a.clone().lerp(b, 0.5);
    middle.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(a, middle, b);
    shape(new THREE.TubeGeometry(curve, 12, 0.018, 4, false), dark, 0, 0, 0);
  };
  const sign = (text: string, x: number, y: number, z: number, width: number, height: number, bg = '#315956', angle = 0) => {
    const map = texture((ctx, size) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = '#e4d9b8';
      ctx.lineWidth = 5;
      ctx.strokeRect(12, 38, size - 24, size - 76);
      ctx.fillStyle = '#f2e9ce';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `bold ${text.length > 16 ? 32 : 44}px sans-serif`;
      ctx.fillText(text, size / 2, size / 2, size - 46);
    }, 512);
    const mesh = shape(new THREE.PlaneGeometry(width, height), new THREE.MeshStandardMaterial({ map, roughness: 0.95, side: THREE.DoubleSide }), x, y + ground(x, z), z);
    mesh.rotation.y = angle;
    return mesh;
  };

  const terrainGeometry = new THREE.PlaneGeometry(166, 166, 64, 64);
  terrainGeometry.rotateX(-Math.PI / 2);
  const vertices = terrainGeometry.getAttribute('position');
  for (let i = 0; i < vertices.count; i++) vertices.setY(i, ground(vertices.getX(i), vertices.getZ(i)));
  terrainGeometry.computeVertexNormals();
  const terrain = new THREE.Mesh(terrainGeometry, street);
  terrain.name = 'walkable-hillside';
  terrain.receiveShadow = true;
  terrain.userData.isEnvironment = true;
  // Raymarch the shared height function instead of testing thousands of ground triangles per shot.
  terrain.raycast = (raycaster, hits) => {
    const end = Math.min(raycaster.far, 400);
    const pointAt = (distance: number) => raycaster.ray.at(distance, new THREE.Vector3());
    let previous = Math.max(0, raycaster.near);
    for (let distance = previous; distance <= end; distance = Math.min(end, distance + 0.8)) {
      const point = pointAt(distance);
      if (Math.abs(point.x) <= 83 && Math.abs(point.z) <= 83 && point.y <= ground(point.x, point.z)) {
        let low = previous;
        let high = distance;
        for (let step = 0; step < 10; step++) {
          const middle = (low + high) / 2;
          const test = pointAt(middle);
          if (test.y > ground(test.x, test.z)) low = middle;
          else high = middle;
        }
        const hit = pointAt(high);
        const normal = new THREE.Vector3(-(ground(hit.x + 0.05, hit.z) - ground(hit.x - 0.05, hit.z)) / 0.1, 1, -(ground(hit.x, hit.z + 0.05) - ground(hit.x, hit.z - 0.05)) / 0.1).normalize();
        hits.push({ distance: high, point: hit, object: terrain, face: { a: 0, b: 0, c: 0, normal, materialIndex: 0 } });
        break;
      }
      if (distance === end) break;
      previous = distance;
    }
  };
  arenaGroup.add(terrain);
  raycastTargets.push(terrain);
  for (const side of [-1, 1]) {
    for (let z = -72; z <= 72; z += 12) {
      const low = Math.min(ground(side * MAP_HALF_SIZE, z - 6), ground(side * MAP_HALF_SIZE, z + 6));
      const high = Math.max(ground(side * MAP_HALF_SIZE, z - 6), ground(side * MAP_HALF_SIZE, z + 6));
      box(side * MAP_HALF_SIZE, low, z, 2, high - low + 3.5, 12, concrete, true);
    }
    box(0, ground(0, side * MAP_HALF_SIZE), side * MAP_HALF_SIZE, 158, 4, 2, concrete, true);
  }

  const building = (x: number, z: number, w: number, d: number, floors: number, base = 0, detail = true) => {
    if (detail) {
      base = ground(x, z + d / 2) + 0.08;
      const low = Math.min(ground(x - w / 2, z + d / 2), ground(x + w / 2, z + d / 2)) - 0.2;
      box(x, low, z, w + 0.06, Math.max(0.25, base - low), d + 0.06, concrete);
    }
    const h = floors * 3.25;
    const finish = random() < 0.4 ? brick : plaster[Math.floor(random() * plaster.length)];
    box(x, base, z, w, h, d, finish, detail);
    box(x, base + h, z, w + 0.45, 0.22, d + 0.45, concrete);
    if (!detail) return;
    for (let level = 1; level < floors; level++) box(x, base + level * 3.25, z, w + 0.12, 0.14, d + 0.12, concrete);
    box(x, base, z + d / 2 + 0.04, w, 0.45, 0.08, concrete);
    const frontZ = z + d / 2 + 0.06;
    const sideX = x + (x > 0 ? -1 : 1) * (w / 2 + 0.06);
    const doorX = x - w * 0.23;
    box(doorX, base, frontZ, 1.35, 2.3, 0.12, door);
    box(doorX + 0.48, base + 1.05, frontZ + 0.08, 0.06, 0.13, 0.05, windowFrame);
    for (let level = 0; level < floors; level++) {
      for (let col = 0; col < 3; col++) {
        if (level === 0 && col === 0) continue;
        const wx = x + (col - 1) * w * 0.28;
        const wy = base + level * 3.25 + 1.25;
        box(wx, wy - 0.07, frontZ, 1.34, 1.31, 0.13, windowFrame);
        box(wx, wy, frontZ + 0.08, 1.18, 1.15, 0.04, windowGlass);
        box(wx, wy, frontZ + 0.12, 0.04, 1.15, 0.035, windowFrame);
        box(sideX, wy - 0.07, z + (col - 1) * d * 0.27, 0.13, 1.31, 1.34, windowFrame);
        box(sideX + Math.sign(-x) * 0.08, wy, z + (col - 1) * d * 0.27, 0.04, 1.15, 1.18, windowGlass);
      }
    }
    if (floors > 1) {
      box(x + w * 0.2, base + 3.12, frontZ + 0.55, w * 0.48, 0.16, 1.3, concrete);
      for (let i = 0; i < 6; i++) box(x - w * 0.03 + i * w * 0.085, base + 3.3, frontZ + 1.13, 0.045, 0.85, 0.045, dark);
      box(x + w * 0.2, base + 4.13, frontZ + 1.13, w * 0.48, 0.045, 0.05, dark);
    }
    const tankX = x + w * 0.21;
    const tankZ = z - d * 0.22;
    shape(new THREE.CylinderGeometry(0.8, 0.65, 1.1, 14), blueTank, tankX, base + h + 0.78, tankZ);
    shape(new THREE.CylinderGeometry(0.84, 0.84, 0.1, 14), blueTank, tankX, base + h + 1.36, tankZ);
    for (const ry of [0.35, 0.66, 0.96]) shape(new THREE.TorusGeometry(0.76, 0.025, 4, 14), dark, tankX, base + h + ry, tankZ).rotation.x = Math.PI / 2;
    if (random() > 0.35) {
      const dish = shape(new THREE.SphereGeometry(0.57, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), concrete, x - w * 0.3, base + h + 0.7, z);
      dish.rotation.x = -0.8;
      box(x - w * 0.3, base + h, z, 0.07, 0.65, 0.07, dark);
    }
    for (let i = 0; i < 3; i++) box(x - w * 0.36, base + h + 0.1, z + i * 0.2, 0.025, 0.9, 0.025, dark);
    if (random() > 0.6) {
      for (let step = 0; step < 5; step++) box(doorX, base, frontZ + 0.2 + (4 - step) * 0.22, 1.7, 0.07 * (step + 1), 0.25, concrete);
    }
  };

  const centers = [-64, -39, -12, 12, 39, 64];
  for (const x of centers) {
    for (const z of centers) {
      building(x, z, 10.5 + random() * 3, 12 + random() * 3.5, 2 + Math.floor(random() * 2));
    }
  }

  // Terraced background housing gives the level a hillside silhouette without blocking the playable streets.
  for (let row = 0; row < 5; row++) {
    for (let col = -7; col <= 7; col++) {
      building(col * 16 + random() * 5, -91 - row * 20, 11 + random() * 5, 12 + random() * 5, 1 + Math.floor(random() * 3), ground(0, -78) + row * 6 + random() * 4, false);
    }
  }
  const mountainMat = material(0x65796c);
  const graniteMat = material(0x8f9b8c);
  for (const [x, z, sy, sx] of [[-125, -200, 95, 80], [115, -245, 130, 76], [210, -180, 95, 64], [-210, -140, 70, 100]]) {
    const mountain = shape(new THREE.SphereGeometry(1, 18, 12), x > 0 ? graniteMat : mountainMat, x, sy * 0.2 + 18, z);
    mountain.scale.set(sx, sy, sx * 0.8);
  }
  arenaGroup.add(createChristLandmark());

  for (const z of [-61, -28, 5, 35, 65]) {
    for (const x of [-5.1, 5.1]) {
      shape(new THREE.CylinderGeometry(0.11, 0.16, 7.4, 8), concrete, x, ground(x, z) + 3.7, z);
      box(x, ground(x, z) + 6.7, z, 1.35, 0.09, 0.09, dark);
    }
    cable(new THREE.Vector3(-5.1, 7, z), new THREE.Vector3(5.1, 7, z + 2), 1.2);
    for (const offset of [-0.28, 0.28]) cable(new THREE.Vector3(-5.1 + offset, 7.1, z), new THREE.Vector3(-5.1 + offset, 7.1, z + 33), 1.4);
  }
  const clothMats = [0xd6bba0, 0x7cabb3, 0x9d4f44, 0xe0ddd0].map(color => new THREE.MeshStandardMaterial({ color, roughness: 1, side: THREE.DoubleSide }));
  for (const z of [-25, 26]) {
    cable(new THREE.Vector3(-8, 4.5, z), new THREE.Vector3(8, 4.5, z), 0.6);
    for (let i = 0; i < 6; i++) shape(new THREE.PlaneGeometry(0.65 + random() * 0.3, 0.9), clothMats[i % 4], -3.5 + i * 1.25, ground(0, z) + 3.9, z).rotation.y = (random() - 0.5) * 0.4;
  }

  sign('MORRO DO SOL', 0, 5.5, 70, 7.5, 1.1, '#3e675b');
  box(-4.2, ground(-4.2, 70), 70, 0.17, 6.25, 0.17, dark);
  box(4.2, ground(4.2, 70), 70, 0.17, 6.25, 0.17, dark);
  sign('MERCEARIA SOL NASCENTE', 12, 2.9, 20.2, 7, 0.85, '#846045');
  sign('BAR DO ZE', -12, 2.65, 20.0, 4.2, 0.8, '#477065');
  sign('RUA DA PAZ', -5.3, 2.7, 28, 1.8, 0.4, '#315576', Math.PI / 2);
  sign('POLICIA', 0, 2, 76.95, 4, 0.7, '#233b51', Math.PI);
  sign('FAVELA', 0, 2, -76.95, 4, 0.7, '#955935');
  for (let i = 0; i < 6; i++) {
    const awning = box(9.3 + i * 1.1, ground(12, 20.8) + 2.5, 20.8, 1.1, 0.08, 1.6, i % 2 ? plaster[0] : plaster[2]);
    awning.rotation.x = 0.16;
  }

  for (const [x, z] of [[-25, 0], [25, 0], [-29, 47], [29, -47], [48, 29], [-48, -29], [3.8, 35], [-3.8, -35]]) {
    box(x, ground(x, z), z, 1.8, 1.05, 1.3, concrete, true);
    box(x, ground(x, z) + 1.05, z, 1.85, 0.1, 1.35, concrete);
  }
  for (let i = 0; i < 20; i++) {
    const x = (i % 2 ? 1 : -1) * (26 + (i % 3) * 24);
    const z = -65 + i * 6.5;
    shape(new THREE.CylinderGeometry(0.13, 0.22, 3.6, 7), trunk, x, ground(x, z) + 1.8, z);
    for (let j = 0; j < 3; j++) shape(new THREE.IcosahedronGeometry(1.5 + random() * 0.7, 1), leaves, x + (random() - 0.5), ground(x, z) + 3.5 + j * 0.4, z + (random() - 0.5));
  }
  for (const z of [-26, 26]) {
    for (const x of [-7, 7]) {
      shape(new THREE.CylinderGeometry(0.38, 0.28, 0.55, 10), terracotta, x, ground(x, z) + 0.28, z);
      shape(new THREE.IcosahedronGeometry(0.55, 1), leaves, x, ground(x, z) + 0.9, z);
    }
  }

  for (const z of [-60, -30, 0, 30, 60]) {
    const lamp = new THREE.PointLight(0xffd3a0, 9, 15, 2);
    lamp.position.set(4.8, ground(4.8, z) + 6.4, z);
    arenaPointLights.push(lamp);
    arenaGroup.add(lamp);
  }

  const pickups: [number, number, SupplyItemType][] = [
    [-3, 42, 'medkit'], [3, -42, 'medkit'], [-3, 5, 'ammo'], [3, -5, 'vest'],
    [-24, 0, 'ammo'], [24, 0, 'medkit'], [-30, 25, 'vest'], [30, -25, 'ammo'],
    [-3, -22, 'medkit'], [3, 22, 'vest'], [-50, 0, 'medkit'], [50, 0, 'ammo'],
    [-26, -50, 'vest'], [26, 50, 'ammo'], [-3, 64, 'ammo'], [3, -64, 'vest'],
    [-50, 26, 'medkit'], [50, -26, 'vest'],
  ];
  const supplyMats = {
    ammo: new THREE.MeshStandardMaterial({ color: 0x7b6b42, roughness: 0.7 }),
    medkit: new THREE.MeshStandardMaterial({ color: 0xe6ddc7, roughness: 0.7 }),
    vest: new THREE.MeshStandardMaterial({ color: 0x38536a, roughness: 0.7 }),
  };
  const supplyColors = { ammo: 0xe7ae54, medkit: 0x65bd91, vest: 0x70b9ed };
  for (const [index, [x, z, type]] of pickups.entries()) {
    const group = new THREE.Group();
    group.position.set(x, ground(x, z), z);
    const core = new THREE.Group();
    core.name = 'floatingCore';
    core.position.y = 1;
    const item = new THREE.Mesh(new THREE.BoxGeometry(type === 'vest' ? 0.55 : 0.7, type === 'vest' ? 0.7 : 0.44, 0.38), supplyMats[type]);
    core.add(item);
    const accent = new THREE.MeshBasicMaterial({ color: supplyColors[type] });
    const mark = new THREE.Mesh(new THREE.BoxGeometry(type === 'medkit' ? 0.1 : 0.4, 0.3, 0.4), accent);
    core.add(mark);
    if (type === 'medkit') core.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.41), accent));
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.8, 24), new THREE.MeshBasicMaterial({ color: supplyColors[type], transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.025;
    group.add(core, ring);
    arenaGroup.add(group);
    supplyStations.push({ id: `morro-${type}-${index}`, type, position: group.position.clone(), meshGroup: group, cooldownSec: 0 });
  }

  // Merge static architecture by material; collision meshes keep their world transforms for raycasting.
  architecture.updateMatrixWorld(true);
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  architecture.traverse(object => {
    if (!(object instanceof THREE.Mesh) || Array.isArray(object.material)) return;
    const geometries = batches.get(object.material) || [];
    const geometry = object.geometry.clone().applyMatrix4(object.matrixWorld);
    if ([brick, concrete, ...plaster].includes(object.material as THREE.MeshStandardMaterial)) {
      const positions = geometry.getAttribute('position');
      const normals = geometry.getAttribute('normal');
      const uv = geometry.getAttribute('uv');
      for (let i = 0; i < positions.count; i++) {
        const horizontal = Math.abs(normals.getY(i)) > 0.5;
        const side = Math.abs(normals.getX(i)) > 0.5;
        uv.setXY(i, (side ? positions.getZ(i) : positions.getX(i)) / 3, (horizontal ? positions.getZ(i) : positions.getY(i)) / 3);
      }
    }
    geometries.push(geometry);
    batches.set(object.material, geometries);
  });
  architecture.clear();
  batches.forEach((geometries, mat) => {
    const geometry = mergeGeometries(geometries, false);
    if (geometry) {
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.castShadow = mesh.receiveShadow = true;
      architecture.add(mesh);
    }
    geometries.forEach(geometry => geometry.dispose());
  });

  return { arenaGroup, colliders, raycastTargets, supplyStations, arenaPointLights, pbrMaterials, normalMapTex };
}