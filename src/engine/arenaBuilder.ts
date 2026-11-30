import * as THREE from 'three';
import { EnemyClassId, WeaponId, WEAPONS_CATALOG, TeamId, TEAMS } from '../types/game';
import { createParafalModel } from './parafalModel';
import { createFalModel } from './falModel';
import { applyBlackWeaponFinish } from './weaponFinish';
export { buildFavelaArena as buildTacticalArena } from './favelaBuilder';

export interface ArenaCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  mesh: THREE.Mesh;
}

export type SupplyItemType = 'ammo' | 'medkit' | 'vest';

export interface SupplyStation {
  id: string;
  type: SupplyItemType;
  position: THREE.Vector3;
  meshGroup: THREE.Group;
  cooldownSec: number;
}

export interface ArenaBuildResult {
  arenaGroup: THREE.Group;
  colliders: ArenaCollider[];
  raycastTargets: THREE.Object3D[];
  supplyStations: SupplyStation[];
  arenaPointLights: THREE.PointLight[];
  pbrMaterials: THREE.MeshStandardMaterial[];
  normalMapTex: THREE.CanvasTexture;
}

export interface EnemyMeshRig {
  root: THREE.Group;
  headMesh: THREE.Mesh;
  torsoMesh: THREE.Mesh;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  weaponArmPivot: THREE.Group;
  enemyMuzzleFlash: THREE.Mesh;
  hpBarGroup: THREE.Group;
  hpBarFill: THREE.Mesh;
  hpBarMat: THREE.MeshBasicMaterial;
  laserBeam: THREE.Mesh;
  hitMeshes: THREE.Mesh[];
  nametagSprite?: THREE.Sprite;
}

function createUnitHeaderSprite(
  label: string,
  weaponCode: string,
  colorHex: number
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 110;
  const ctx = canvas.getContext('2d')!;

  const hexStr = `#${colorHex.toString(16).padStart(6, '0')}`;

  ctx.fillStyle = 'rgba(9, 11, 14, 0.86)';
  ctx.strokeStyle = hexStr;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(16, 12, 480, 84, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F1F5F9';
  ctx.font = 'bold 26px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${label} • [${weaponCode}]`, 256, 54);

  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.85, 0.4, 1);
  sprite.position.set(0, 0.32, 0);
  return sprite;
}

function createEnemyHeldWeapon3D(weaponId: WeaponId): {
  gunGroup: THREE.Group;
  muzzleFlash: THREE.Mesh;
} {
  const gunGroup = new THREE.Group();
  gunGroup.name = 'held-weapon';
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x141719,
    roughness: 0.35,
    metalness: 0.75,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x292d30,
    roughness: 0.25,
    metalness: 0.85,
  });

  const spec = WEAPONS_CATALOG[weaponId];
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x131619, metalness: 0.5, roughness: 0.44 });

  let muzzleZ = 0.65;

  if (weaponId === 'parafal' || weaponId === 'fal') {
    const model = weaponId === 'fal' ? createFalModel() : createParafalModel();
    model.root.rotation.y = Math.PI;
    model.root.position.set(0, 0.05, 0.12);
    gunGroup.add(model.root);
    muzzleZ = weaponId === 'fal' ? 0.935 : 0.88;
  } else if (weaponId === 'pistol') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.34), darkMetal);
    body.position.set(0, 0.04, 0.26);
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.18), steelMat);
    barrel.position.set(0, 0.07, 0.42);
    const laser = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.03, 0.24), accentMat);
    laser.position.set(0, 0.02, 0.28);
    gunGroup.add(body, barrel, laser);
    muzzleZ = 0.54;
  } else if (weaponId === 'shotgun') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.15, 0.68), darkMetal);
    body.position.set(0, 0.03, 0.34);
    const doubleBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.72, 8), steelMat);
    doubleBarrel.rotation.x = Math.PI / 2;
    doubleBarrel.position.set(0, 0.08, 0.48);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.28), accentMat);
    pump.position.set(0, -0.02, 0.46);
    gunGroup.add(body, doubleBarrel, pump);
    muzzleZ = 0.86;
  } else if (weaponId === 'sniper') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.95), darkMetal);
    chassis.position.set(0, 0.04, 0.46);
    const longBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.05, 8), steelMat);
    longBarrel.rotation.x = Math.PI / 2;
    longBarrel.position.set(0, 0.07, 0.68);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.38, 10), accentMat);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.16, 0.36);
    gunGroup.add(chassis, longBarrel, scope);
    muzzleZ = 1.22;
  } else {
    // Assault Rifle M4-Vanguard
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.14, 0.64), darkMetal);
    receiver.position.set(0, 0.04, 0.34);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.55, 8), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.06, 0.62);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.11), accentMat);
    mag.position.set(0, -0.1, 0.38);
    mag.rotation.x = 0.22;
    gunGroup.add(receiver, barrel, mag);
    muzzleZ = 0.92;
  }

  const flashMat = new THREE.MeshBasicMaterial({
    color: spec.tracerColor,
    transparent: true,
    opacity: 0.92,
  });
  const muzzleFlash = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), flashMat);
  muzzleFlash.position.set(0, 0.06, muzzleZ);
  muzzleFlash.visible = false;
  gunGroup.add(muzzleFlash);
  applyBlackWeaponFinish(gunGroup);

  return { gunGroup, muzzleFlash };
}

export function createEnemyUnitMesh(
  enemyId: string,
  enemyClass: EnemyClassId,
  customCallsign?: string,
  customColorHex?: number,
  equippedWeapon: WeaponId = 'rifle',
  team?: TeamId
): EnemyMeshRig {
  const root = new THREE.Group();
  const hitMeshes: THREE.Mesh[] = [];

  const classThemes: Record<
    EnemyClassId,
    { armorColor: number; glowColor: number; scale: number; headScale: number; label: string }
  > = {
    assault: {
      armorColor: 0x52637a,
      glowColor: 0xff5500,
      scale: 1.0,
      headScale: 1.0,
      label: 'ASSALTO',
    },
    flanker: {
      armorColor: 0x3b4d66,
      glowColor: 0x00f0ff,
      scale: 0.95,
      headScale: 1.05,
      label: 'CORREDOR CQB',
    },
    marksman: {
      armorColor: 0x6b4c63,
      glowColor: 0xff1e42,
      scale: 1.02,
      headScale: 1.05,
      label: 'ATIRADOR',
    },
    juggernaut: {
      armorColor: 0x6e5b49,
      glowColor: 0xffaa00,
      scale: 1.24,
      headScale: 1.0,
      label: 'JUGGERNAUT',
    },
    target: {
      armorColor: 0x475569,
      glowColor: 0x10b981,
      scale: 1.0,
      headScale: 1.12,
      label: 'ALVO',
    },
    operator_pvp: {
      armorColor: 0x52637a,
      glowColor: customColorHex || 0x00f0ff,
      scale: 1.02,
      headScale: 1.06,
      label: customCallsign || 'OPERADOR',
    },
  };

  const theme = { ...classThemes[enemyClass] };
  if (team) {
    theme.glowColor = TEAMS[team].colorHex;
    theme.armorColor = team === 'policia' ? 0x25303b : 0x795744;
    theme.label = TEAMS[team].name.toUpperCase();
  }

  const armorMat = new THREE.MeshStandardMaterial({
    color: theme.armorColor,
    emissive: theme.glowColor,
    emissiveIntensity: team ? 0.015 : 0.12,
    roughness: 0.36,
    metalness: 0.34,
  });

  const darkJointMat = new THREE.MeshStandardMaterial({
    color: 0x283444,
    roughness: 0.5,
    metalness: 0.3,
  });

  const visorMat = new THREE.MeshBasicMaterial({
    color: theme.glowColor,
  });

  // Articulated Left & Right Leg Pivots (Hip joint at y = 0.85 so legs swing physically when running!)
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.21 * theme.scale, 0.85, 0);
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.85, 0.26), darkJointMat);
  leftLeg.position.set(0, -0.425, 0);
  leftLeg.castShadow = true;
  leftLeg.userData = { enemyId, hitZone: 'body', isRemotePlayer: enemyClass === 'operator_pvp' };
  leftLegPivot.add(leftLeg);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.21 * theme.scale, 0.85, 0);
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.85, 0.26), darkJointMat);
  rightLeg.position.set(0, -0.425, 0);
  rightLeg.castShadow = true;
  rightLeg.userData = { enemyId, hitZone: 'body', isRemotePlayer: enemyClass === 'operator_pvp' };
  rightLegPivot.add(rightLeg);

  root.add(leftLegPivot, rightLegPivot);
  hitMeshes.push(leftLeg, rightLeg);

  // Armored Torso (Chest + Core)
  const torsoMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.76 * theme.scale, 0.88 * theme.scale, 0.44 * theme.scale),
    armorMat
  );
  torsoMesh.position.set(0, 1.26, 0);
  torsoMesh.castShadow = true;
  torsoMesh.userData = { enemyId, hitZone: 'body', isRemotePlayer: enemyClass === 'operator_pvp' };
  root.add(torsoMesh);
  hitMeshes.push(torsoMesh);

  // Glowing chest core plate
  const chestCore = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.48 * theme.scale), visorMat);
  chestCore.position.set(0, 1.32, 0);
  chestCore.userData = { enemyId, hitZone: 'body', isRemotePlayer: enemyClass === 'operator_pvp' };
  root.add(chestCore);
  hitMeshes.push(chestCore);

  // Articulated Left Arm Pivot
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.52 * theme.scale, 1.52, 0);
  const leftShoulder = new THREE.Mesh(
    new THREE.BoxGeometry(0.25 * theme.scale, 0.62, 0.28),
    armorMat
  );
  leftShoulder.position.set(0, -0.22, 0.08);
  leftShoulder.userData = {
    enemyId,
    hitZone: 'body',
    isRemotePlayer: enemyClass === 'operator_pvp',
  };
  leftArmPivot.add(leftShoulder);
  root.add(leftArmPivot);
  hitMeshes.push(leftShoulder);

  // Articulated Right Weapon Arm Pivot + Distinct 3D Weapon Model in Hand!
  const weaponArmPivot = new THREE.Group();
  weaponArmPivot.position.set(0.48 * theme.scale, 1.44, 0.06);

  const rightShoulder = new THREE.Mesh(
    new THREE.BoxGeometry(0.26 * theme.scale, 0.34, 0.34),
    armorMat
  );
  rightShoulder.position.set(0, 0.04, 0);
  rightShoulder.userData = {
    enemyId,
    hitZone: 'body',
    isRemotePlayer: enemyClass === 'operator_pvp',
  };
  weaponArmPivot.add(rightShoulder);
  hitMeshes.push(rightShoulder);

  const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.48), darkJointMat);
  forearm.position.set(0, -0.14, 0.22);
  weaponArmPivot.add(forearm);

  const { gunGroup, muzzleFlash } = createEnemyHeldWeapon3D(equippedWeapon);
  gunGroup.position.set(0, -0.14, 0.18);
  weaponArmPivot.add(gunGroup);

  root.add(weaponArmPivot);

  // Enemy Head + Glowing Visor (CRITICAL HEADSHOT HITBOX!)
  const headSize = 0.42 * theme.headScale;
  const headMesh = new THREE.Mesh(
    new THREE.BoxGeometry(headSize, headSize, headSize),
    team ? new THREE.MeshStandardMaterial({ color: 0x9d7658, roughness: 0.8 }) : armorMat
  );
  headMesh.position.set(0, 1.94, 0);
  headMesh.castShadow = true;
  headMesh.userData = { enemyId, hitZone: 'head', isRemotePlayer: enemyClass === 'operator_pvp' };
  root.add(headMesh);
  hitMeshes.push(headMesh);

  // Bright Neon Tactical Visor Band around Head
  const visorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(headSize + 0.04, team ? 0.12 : 0.16, headSize + 0.04),
    team ? new THREE.MeshStandardMaterial({ color: team === 'policia' ? 0x192634 : 0x3c3630, roughness: 0.8 }) : visorMat
  );
  visorMesh.position.set(0, team ? 2.12 : 1.96, 0);
  visorMesh.userData = { enemyId, hitZone: 'head', isRemotePlayer: enemyClass === 'operator_pvp' };
  root.add(visorMesh);
  hitMeshes.push(visorMesh);

  // Targeting Laser Sight
  const laserGeo = new THREE.CylinderGeometry(0.008, 0.008, 24, 6);
  laserGeo.rotateX(Math.PI / 2);
  laserGeo.translate(0, 0, 12);
  const laserMat = new THREE.MeshBasicMaterial({
    color: theme.glowColor,
    transparent: true,
    opacity: 0.42,
  });
  const laserBeam = new THREE.Mesh(laserGeo, laserMat);
  laserBeam.position.set(0.48 * theme.scale, 1.3, 0.65);
  laserBeam.visible = false;
  root.add(laserBeam);

  // Prominent Billboard 3D Health Bar + Weapon Badge above Head (Always faces player camera)
  const hpBarGroup = new THREE.Group();
  hpBarGroup.position.set(0, 2.52, 0);

  const hpBorder = new THREE.Mesh(
    new THREE.PlaneGeometry(1.38, 0.22),
    new THREE.MeshBasicMaterial({
      color: 0x090b0e,
      side: THREE.DoubleSide,
      depthTest: true,
    })
  );
  hpBorder.renderOrder = 10;
  hpBarGroup.add(hpBorder);

  const hpBg = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 0.14),
    new THREE.MeshBasicMaterial({
      color: 0x1e293b,
      side: THREE.DoubleSide,
      depthTest: true,
    })
  );
  hpBg.position.z = 0.002;
  hpBg.renderOrder = 11;
  hpBarGroup.add(hpBg);

  const hpBarMat = new THREE.MeshBasicMaterial({
    color: 0x10b981, // Starts emerald green, shifts to amber & crimson as HP drops
    side: THREE.DoubleSide,
    depthTest: true,
  });
  const hpBarFill = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.12), hpBarMat);
  hpBarFill.position.z = 0.005;
  hpBarFill.renderOrder = 12;
  hpBarGroup.add(hpBarFill);

  const weaponCode = WEAPONS_CATALOG[equippedWeapon].code;
  const nametagSprite = createUnitHeaderSprite(
    customCallsign || theme.label,
    weaponCode,
    theme.glowColor
  );
  nametagSprite.renderOrder = 13;
  hpBarGroup.add(nametagSprite);

  root.add(hpBarGroup);

  return {
    root,
    headMesh,
    torsoMesh,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    weaponArmPivot,
    enemyMuzzleFlash: muzzleFlash,
    hpBarGroup,
    hpBarFill,
    hpBarMat,
    laserBeam,
    hitMeshes,
    nametagSprite,
  };
}
