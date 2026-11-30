import * as THREE from 'three';

export function applyBlackWeaponFinish(root: THREE.Object3D) {
  const visited = new Set<THREE.Material>();
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (visited.has(material) || material.transparent || !('color' in material)) continue;
      visited.add(material);
      if (material.userData.blackFinishApplied) continue;
      const surface = material as THREE.MeshStandardMaterial;
      const gray = THREE.MathUtils.clamp((surface.color.r + surface.color.g + surface.color.b) / 3 * 0.4, 0.002, 0.009);
      surface.color.setRGB(gray, gray, gray);
      if (surface.emissive) surface.emissive.setHex(0x000000);
      if (surface instanceof THREE.MeshStandardMaterial) {
        surface.roughness = Math.max(0.72, surface.roughness);
        surface.metalness = Math.min(0.35, surface.metalness);
        surface.envMapIntensity = 0.25;
      }
      material.userData.blackFinishApplied = true;
    }
  });
}