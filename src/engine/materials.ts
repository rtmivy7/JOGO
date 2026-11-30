import * as THREE from 'three';

export function loadSurfaceTexture(path: string, fallback: THREE.Texture, repeats: [number, number], color = false) {
  if (typeof window === 'undefined') return fallback;
  const result = new THREE.TextureLoader().load(path);
  result.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  result.wrapS = result.wrapT = THREE.RepeatWrapping;
  result.repeat.set(...repeats);
  result.anisotropy = 8;
  return result;
}

export function createSkyTexture(night = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const context = canvas.getContext('2d')!;
  const gradient = context.createLinearGradient(0, 0, 0, 512);
  gradient.addColorStop(0, night ? '#101b31' : '#437da8');
  gradient.addColorStop(0.42, night ? '#283a52' : '#a8c7d7');
  gradient.addColorStop(0.56, night ? '#435063' : '#e0d7bd');
  gradient.addColorStop(1, night ? '#1d2733' : '#989487');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 18; i++) {
    const x = (i * 149) % 1024;
    const y = 105 + (i * 41) % 110;
    const cloud = context.createRadialGradient(x, y, 0, x, y, 60 + i % 3 * 15);
    cloud.addColorStop(0, night ? 'rgba(117,133,153,0.12)' : 'rgba(255,246,226,0.3)');
    cloud.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = cloud;
    context.fillRect(x - 90, y - 70, 180, 140);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.mapping = THREE.EquirectangularReflectionMapping;
  return texture;
}