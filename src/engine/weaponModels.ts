import * as THREE from 'three';
import { WeaponId } from '../types/game';
import { createParafalModel } from './parafalModel';
import { createFalModel } from './falModel';
import { applyBlackWeaponFinish } from './weaponFinish';

export interface WeaponViewmodelRig {
  root: THREE.Group;
  slideOrBolt: THREE.Object3D;
  magazine: THREE.Object3D;
  muzzlePoint: THREE.Object3D;
  muzzleFlashGroup: THREE.Group;
  hipPosition: THREE.Vector3;
  adsPosition: THREE.Vector3;
}

export function createWeaponViewmodel(weaponId: WeaponId): WeaponViewmodelRig {
  if (weaponId === 'fal') {
    const rig = createFalModel();
    rig.root.position.copy(rig.hipPosition);
    return rig;
  }
  if (weaponId === 'parafal') {
    const rig = createParafalModel();
    rig.root.position.copy(rig.hipPosition);
    return rig;
  }
  const root = new THREE.Group();
  const slideOrBolt = new THREE.Group();
  const magazine = new THREE.Group();
  const muzzlePoint = new THREE.Object3D();
  const muzzleFlashGroup = new THREE.Group();

  // Black steel and polymer retain subtle highlights without colored paint.
  const gunmetalDark = new THREE.MeshStandardMaterial({
    color: 0x151719,
    roughness: 0.32,
    metalness: 0.45,
  });
  const gunmetalMid = new THREE.MeshStandardMaterial({
    color: 0x1d2022,
    roughness: 0.36,
    metalness: 0.42,
  });
  const polymerMatte = new THREE.MeshStandardMaterial({
    color: 0x101214,
    roughness: 0.62,
    metalness: 0.18,
  });
  const chromeSteel = new THREE.MeshStandardMaterial({
    color: 0x292c2e,
    roughness: 0.18,
    metalness: 0.75,
  });
  const cyanGlow = new THREE.MeshStandardMaterial({ color: 0x16191b, roughness: 0.43, metalness: 0.6 });
  const amberGlow = new THREE.MeshStandardMaterial({ color: 0x181a1c, roughness: 0.43, metalness: 0.6 });
  const crimsonGlow = new THREE.MeshStandardMaterial({ color: 0x121517, roughness: 0.48, metalness: 0.5 });

  let hipPosition = new THREE.Vector3(0.24, -0.22, -0.44);
  let adsPosition = new THREE.Vector3(0.0, -0.135, -0.34);

  if (weaponId === 'pistol') {
    hipPosition = new THREE.Vector3(0.21, -0.21, -0.38);
    adsPosition = new THREE.Vector3(0.0, -0.125, -0.30);

    // Lower receiver / frame
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.036, 0.23), polymerMatte);
    frame.position.set(0, -0.01, -0.02);
    root.add(frame);

    // Grip
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.13, 0.062), polymerMatte);
    grip.position.set(0, -0.08, 0.055);
    grip.rotation.x = 0.24;
    root.add(grip);

    // Magazine inside grip
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.125, 0.048), gunmetalMid);
    const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.016, 0.058), cyanGlow);
    magBase.position.y = -0.062;
    mag.add(magBase);
    magazine.position.set(0, -0.085, 0.058);
    magazine.rotation.x = 0.24;
    magazine.add(mag);
    root.add(magazine);

    // Underbarrel tactical laser module
    const laserBox = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.028, 0.095), gunmetalMid);
    laserBox.position.set(0, -0.032, -0.075);
    root.add(laserBox);

    const laserLens = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.01, 12), cyanGlow);
    laserLens.rotation.x = Math.PI / 2;
    laserLens.position.set(0, -0.032, -0.125);
    root.add(laserLens);

    // Subtle laser beam
    const beamGeo = new THREE.CylinderGeometry(0.0012, 0.0012, 6, 6);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.22,
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.rotation.x = Math.PI / 2;
    beam.position.set(0, -0.032, -3.13);
    root.add(beam);

    // Slide (moves on recoil)
    const slideMesh = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.042, 0.24), gunmetalDark);
    slideMesh.position.set(0, 0.024, -0.02);
    slideOrBolt.add(slideMesh);

    // Chrome inner barrel
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.26, 12), chromeSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.022, -0.035);
    root.add(barrel);

    // Tritium rear and front sights
    const rearSightL = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.012), cyanGlow);
    rearSightL.position.set(-0.014, 0.05, 0.085);
    const rearSightR = rearSightL.clone();
    rearSightR.position.x = 0.014;
    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.014, 0.014), amberGlow);
    frontSight.position.set(0, 0.05, -0.125);
    slideOrBolt.add(rearSightL, rearSightR, frontSight);

    // Cyan accent strip on slide
    const sideAccent = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.006, 0.16), cyanGlow);
    sideAccent.position.set(0, 0.024, -0.03);
    slideOrBolt.add(sideAccent);

    root.add(slideOrBolt);
    muzzlePoint.position.set(0, 0.024, -0.18);
  } else if (weaponId === 'rifle') {
    hipPosition = new THREE.Vector3(0.24, -0.22, -0.45);
    adsPosition = new THREE.Vector3(0.0, -0.145, -0.32);

    // Main receiver
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.082, 0.34), gunmetalDark);
    receiver.position.set(0, 0, 0.02);
    root.add(receiver);

    // Handguard / rail shroud
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.068, 0.32), gunmetalMid);
    handguard.position.set(0, 0.004, -0.28);
    root.add(handguard);

    // Amber heat vents on handguard
    const ventStrip = new THREE.Mesh(new THREE.BoxGeometry(0.061, 0.01, 0.24), amberGlow);
    ventStrip.position.set(0, 0.01, -0.28);
    root.add(ventStrip);

    // Barrel + Muzzle brake
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.28, 12), chromeSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.008, -0.5);
    root.add(barrel);

    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.12, 12), polymerMatte);
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0.008, -0.61);
    root.add(suppressor);

    // Tactical Stock
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.095, 0.24), polymerMatte);
    stock.position.set(0, -0.015, 0.26);
    root.add(stock);

    // Pistol grip
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.13, 0.06), polymerMatte);
    grip.position.set(0, -0.09, 0.11);
    grip.rotation.x = 0.28;
    root.add(grip);

    // Curved Assault Magazine
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.17, 0.072), gunmetalMid);
    const magStripe = new THREE.Mesh(new THREE.BoxGeometry(0.047, 0.02, 0.074), amberGlow);
    magStripe.position.y = -0.065;
    magBody.add(magStripe);
    magazine.position.set(0, -0.11, -0.05);
    magazine.rotation.x = -0.18;
    magazine.add(magBody);
    root.add(magazine);

    // Bolt carrier (moves on fire)
    const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.026, 0.11), chromeSteel);
    bolt.position.set(0, 0.02, 0.02);
    slideOrBolt.add(bolt);
    root.add(slideOrBolt);

    // Holographic Reflex Optic (aligned with adsPosition!)
    const opticBase = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.02, 0.1), gunmetalMid);
    opticBase.position.set(0, 0.052, 0.0);
    root.add(opticBase);

    const opticFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.055, 0.07), gunmetalDark);
    opticFrameL.position.set(-0.024, 0.085, 0.0);
    const opticFrameR = opticFrameL.clone();
    opticFrameR.position.x = 0.024;
    const opticFrameTop = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.008, 0.07), gunmetalDark);
    opticFrameTop.position.set(0, 0.112, 0.0);
    root.add(opticFrameL, opticFrameR, opticFrameTop);

    // Translucent cyan holographic glass & dot
    const holoGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.042, 0.045),
      new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
      })
    );
    holoGlass.position.set(0, 0.085, 0.0);
    root.add(holoGlass);

    const holoDot = new THREE.Mesh(new THREE.RingGeometry(0.003, 0.0055, 16), cyanGlow);
    holoDot.position.set(0, 0.085, -0.001);
    root.add(holoDot);

    muzzlePoint.position.set(0, 0.008, -0.68);
  } else if (weaponId === 'shotgun') {
    hipPosition = new THREE.Vector3(0.25, -0.23, -0.44);
    adsPosition = new THREE.Vector3(0.0, -0.135, -0.33);

    // Heavy shotgun receiver
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.088, 0.36), gunmetalDark);
    receiver.position.set(0, 0, 0.04);
    root.add(receiver);

    // Top barrel + Under-barrel tubular magazine
    const topBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.56, 14), gunmetalMid);
    topBarrel.rotation.x = Math.PI / 2;
    topBarrel.position.set(0, 0.024, -0.34);
    root.add(topBarrel);

    const tubeMag = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.52, 14), chromeSteel);
    tubeMag.rotation.x = Math.PI / 2;
    tubeMag.position.set(0, -0.016, -0.32);
    root.add(tubeMag);

    // Heavy breacher muzzle choke
    const breacherChoke = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.024, 0.09, 12), polymerMatte);
    breacherChoke.rotation.x = Math.PI / 2;
    breacherChoke.position.set(0, 0.024, -0.63);
    root.add(breacherChoke);

    // Pump handle (moves back and forth via slideOrBolt)
    const pumpForend = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.056, 0.22), polymerMatte);
    pumpForend.position.set(0, -0.022, -0.28);
    const pumpAccent = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.012, 0.16), crimsonGlow);
    pumpAccent.position.set(0, -0.022, -0.28);
    slideOrBolt.add(pumpForend, pumpAccent);
    root.add(slideOrBolt);

    // Side shell saddle with glowing shells
    for (let i = 0; i < 4; i++) {
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.048, 8), crimsonGlow);
      shell.position.set(-0.04, 0.005, -0.04 + i * 0.032);
      magazine.add(shell);
    }
    root.add(magazine);

    // Rear ghost ring sight
    const sightRing = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.003, 8, 16), amberGlow);
    sightRing.position.set(0, 0.062, 0.06);
    root.add(sightRing);

    const frontBead = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.018, 0.014), cyanGlow);
    frontBead.position.set(0, 0.056, -0.58);
    root.add(frontBead);

    // Stock
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.25), polymerMatte);
    stock.position.set(0, -0.025, 0.28);
    root.add(stock);

    muzzlePoint.position.set(0, 0.024, -0.69);
  } else {
    // SR-99 LONGBOW RAIL SNIPER
    hipPosition = new THREE.Vector3(0.26, -0.23, -0.48);
    adsPosition = new THREE.Vector3(0.0, -0.152, -0.28);

    // Long heavy chassis
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.085, 0.48), gunmetalDark);
    chassis.position.set(0, 0, 0.04);
    root.add(chassis);

    // Dual electromagnetic rail barrels
    const upperRail = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.022, 0.68), gunmetalMid);
    upperRail.position.set(0, 0.026, -0.48);
    const lowerRail = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.022, 0.64), gunmetalMid);
    lowerRail.position.set(0, -0.012, -0.46);
    root.add(upperRail, lowerRail);

    // Glowing plasma core between the rails
    const railCore = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.014, 0.66), cyanGlow);
    railCore.position.set(0, 0.007, -0.47);
    root.add(railCore);

    // Capacitor ribs along barrel
    for (let i = 0; i < 5; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.056, 0.022), chromeSteel);
      rib.position.set(0, 0.007, -0.24 - i * 0.11);
      root.add(rib);
    }

    // Heavy Box Magazine
    const sniperMag = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.13, 0.12), gunmetalMid);
    const magGlow = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.018, 0.122), cyanGlow);
    magGlow.position.y = -0.045;
    sniperMag.add(magGlow);
    magazine.position.set(0, -0.09, -0.02);
    magazine.add(sniperMag);
    root.add(magazine);

    // Bolt handle (reciprocates on shot)
    const boltBody = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.18, 12), chromeSteel);
    boltBody.rotation.x = Math.PI / 2;
    boltBody.position.set(0.026, 0.022, 0.08);
    slideOrBolt.add(boltBody);
    root.add(slideOrBolt);

    // High-power Sniper Scope Assembly
    const scopeMount = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.036, 0.18), gunmetalMid);
    scopeMount.position.set(0, 0.058, 0.0);
    root.add(scopeMount);

    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.28, 16), gunmetalDark);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.088, -0.01);
    root.add(scopeTube);

    const scopeRingFront = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.003, 8, 20), cyanGlow);
    scopeRingFront.position.set(0, 0.088, -0.15);
    const scopeRingBack = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.003, 8, 20), cyanGlow);
    scopeRingBack.position.set(0, 0.088, 0.13);
    root.add(scopeRingFront, scopeRingBack);

    muzzlePoint.position.set(0, 0.007, -0.84);
  }

  // Create 3D Muzzle Flash Starburst attached to muzzlePoint
  const flashMat = new THREE.MeshBasicMaterial({
    color: weaponId === 'sniper' || weaponId === 'pistol' ? 0x00f0ff : 0xffaa00,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const plane1 = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.18), flashMat);
  const plane2 = plane1.clone();
  plane2.rotation.z = Math.PI / 4;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.26, 8), flashMat);
  cone.rotation.x = -Math.PI / 2;
  cone.position.z = -0.11;

  muzzleFlashGroup.add(plane1, plane2, cone);
  muzzleFlashGroup.visible = false;
  muzzlePoint.add(muzzleFlashGroup);
  root.add(muzzlePoint);

  root.position.copy(hipPosition);
  applyBlackWeaponFinish(root);

  return {
    root,
    slideOrBolt,
    magazine,
    muzzlePoint,
    muzzleFlashGroup,
    hipPosition,
    adsPosition,
  };
}
