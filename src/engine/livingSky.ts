import * as THREE from 'three';

export const SUN_POSITION = new THREE.Vector3(18, 175, -300);
export const BIRD_COUNT = 10;

export function createBird() {
  const root = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({ color: 0x272d2d, side: THREE.DoubleSide, fog: true });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.32, 3, 6), material);
  body.rotation.x = Math.PI / 2;
  root.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 5), material);
  head.position.z = -0.23;
  root.add(head);
  const wingGeometry = new THREE.BufferGeometry();
  wingGeometry.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, -0.08, 0.95, 0, 0.05, 0.65, 0, 0.23,
    0, 0, -0.08, 0.65, 0, 0.23, 0, 0, 0.15,
  ], 3));
  wingGeometry.computeVertexNormals();
  const left = new THREE.Group();
  const right = new THREE.Group();
  left.add(new THREE.Mesh(wingGeometry, material));
  right.add(new THREE.Mesh(wingGeometry, material));
  right.scale.x = -1;
  root.add(left, right);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.25, 3), material);
  tail.rotation.x = Math.PI / 2;
  tail.position.z = 0.29;
  root.add(tail);
  root.scale.setScalar(1.5);
  root.name = 'flying-bird';
  return { root, left, right };
}

export function createLivingSky() {
  const root = new THREE.Group();
  root.name = 'living-sky';
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const puffs = [[100, 159, 59], [166, 126, 72], [228, 83, 72], [299, 116, 80], [365, 142, 60], [421, 162, 42], [254, 162, 88]];
  for (const [x, y, radius] of puffs) {
    const gradient = ctx.createRadialGradient(x, y - radius * 0.18, radius * 0.12, x, y, radius);
    gradient.addColorStop(0, 'rgba(255,253,245,0.94)');
    gradient.addColorStop(0.56, 'rgba(244,246,244,0.88)');
    gradient.addColorStop(0.82, 'rgba(206,218,222,0.42)');
    gradient.addColorStop(1, 'rgba(207,221,227,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  const cloudTexture = new THREE.CanvasTexture(canvas);
  cloudTexture.colorSpace = THREE.SRGBColorSpace;
  const cloudMaterial = new THREE.SpriteMaterial({ map: cloudTexture, transparent: true, opacity: 0.83, depthWrite: false, fog: false });
  const clouds: { sprite: THREE.Sprite; baseX: number; phase: number }[] = [];
  for (let i = 0; i < 9; i++) {
    const sprite = new THREE.Sprite(cloudMaterial);
    sprite.name = 'cloud';
    const baseX = -210 + (i % 5) * 100;
    sprite.position.set(baseX, 100 + (i % 3) * 25, -260 - Math.floor(i / 5) * 95);
    sprite.scale.set(90 + (i % 3) * 17, 45 + (i % 3) * 8, 1);
    root.add(sprite);
    clouds.push({ sprite, baseX, phase: i * 1.3 });
  }

  const sun = new THREE.Group();
  sun.name = 'sun';
  sun.position.copy(SUN_POSITION);
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(6.4, 20, 12), new THREE.MeshBasicMaterial({ color: 0xffedbd, fog: false, toneMapped: false }));
  sun.add(sunDisc);
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = haloCanvas.height = 128;
  const haloContext = haloCanvas.getContext('2d')!;
  const halo = haloContext.createRadialGradient(64, 64, 12, 64, 64, 64);
  halo.addColorStop(0, 'rgba(255,226,165,0.55)');
  halo.addColorStop(0.35, 'rgba(255,219,147,0.16)');
  halo.addColorStop(1, 'rgba(255,221,157,0)');
  haloContext.fillStyle = halo;
  haloContext.fillRect(0, 0, 128, 128);
  const haloTexture = new THREE.CanvasTexture(haloCanvas);
  haloTexture.colorSpace = THREE.SRGBColorSpace;
  const haloSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  haloSprite.scale.set(52, 52, 1);
  sun.add(haloSprite);
  root.add(sun);

  const birds = Array.from({ length: BIRD_COUNT }, (_, index) => {
    const bird = createBird();
    root.add(bird.root);
    return { ...bird, phase: index * 0.78, flock: index < 6 ? 0 : 1 };
  });
  let isNight = false;
  const update = (time: number) => {
    clouds.forEach(cloud => { cloud.sprite.position.x = cloud.baseX + Math.sin(time * 0.014 + cloud.phase) * 22; });
    birds.forEach(bird => {
      const angle = time * (bird.flock ? 0.075 : 0.11) + bird.phase;
      const radius = bird.flock ? 46 : 30;
      bird.root.position.set(Math.cos(angle) * radius, (bird.flock ? 91 : 64) + Math.sin(angle * 1.7) * 4, (bird.flock ? -160 : -80) + Math.sin(angle) * radius * 0.55);
      bird.root.rotation.y = Math.atan2(Math.sin(angle), -Math.cos(angle) * 0.55);
      bird.root.rotation.z = Math.sin(angle) * 0.12;
      const flap = Math.sin(time * 7.5 + bird.phase) * (0.22 + Math.max(0, Math.sin(time * 0.7 + bird.phase)) * 0.35);
      bird.left.rotation.z = flap;
      bird.right.rotation.z = -flap;
    });
  };
  const setNight = (night: boolean) => {
    isNight = night;
    sun.visible = !night;
    cloudMaterial.opacity = night ? 0.23 : 0.83;
    cloudMaterial.color.setHex(night ? 0x7c8da6 : 0xffffff);
  };
  const dispose = () => {
    root.removeFromParent();
    const materials = new Set<THREE.Material>();
    const geometries = new Set<THREE.BufferGeometry>();
    root.traverse(object => {
      if (object instanceof THREE.Mesh) {
        geometries.add(object.geometry);
        (Array.isArray(object.material) ? object.material : [object.material]).forEach(material => materials.add(material));
      } else if (object instanceof THREE.Sprite) materials.add(object.material);
    });
    geometries.forEach(geometry => geometry.dispose());
    materials.forEach(material => material.dispose());
    cloudTexture.dispose();
    haloTexture.dispose();
  };
  update(0);
  return { root, update, setNight, dispose, getStatus: () => ({ sunVisible: !isNight, clouds: clouds.length, birds: birds.length, birdPosition: birds[0].root.position.toArray() }) };
}