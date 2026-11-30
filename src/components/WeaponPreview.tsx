import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createWeaponViewmodel } from '../engine/weaponModels';
import type { WeaponId } from '../types/game';

export function WeaponPreview({ weapon }: { weapon: WeaponId }) {
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true }); }
    catch { return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(24, 3, 0.01, 10);
    camera.position.set(1.22, 0.18, 0.12);
    camera.lookAt(0, -0.025, -0.12);
    scene.add(new THREE.HemisphereLight(0xe6efff, 0x9e6d47, 2.5));
    const key = new THREE.DirectionalLight(0xffffff, 5);
    key.position.set(1.5, 0.7, -0.2);
    const fill = new THREE.DirectionalLight(0x8fbcdf, 1.5);
    fill.position.set(-1, 1, 2);
    scene.add(key, fill);
    const rig = createWeaponViewmodel(weapon);
    rig.root.position.set(0, 0, 0);
    scene.add(rig.root);
    element.appendChild(renderer.domElement);
    const resize = () => {
      const { width, height } = element.getBoundingClientRect();
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();
    let frame = 0;
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const draw = (time: number) => {
      if (!reducedMotion) rig.root.rotation.y = Math.sin(time * 0.00045) * 0.065;
      renderer.render(scene, camera);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      scene.traverse(object => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          (Array.isArray(object.material) ? object.material : [object.material]).forEach(material => material.dispose());
        }
      });
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [weapon]);
  return <div ref={container} className="weapon-preview" role="img" aria-label={`Modelo 3D: ${weapon === 'parafal' ? 'Parafal com coronha tubular e carregador reto' : weapon === 'fal' ? 'G3 com coronha fixa e carregador reto' : weapon}`} />;
}