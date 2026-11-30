import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { GraphicsSettings } from '../types/game';

/**
 * Contrast-Adaptive Sharpening (CAS) + Bright Gamma/Exposure Boost Shader for high-visibility 4K / Full HD combat
 */
const TacticalCasShader = {
  uniforms: {
    tDiffuse: { value: null },
    resolution: { value: new THREE.Vector2(1920, 1080) },
    sharpenAmount: { value: 0.42 },
    brightnessGain: { value: 1.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 resolution;
    uniform float sharpenAmount;
    uniform float brightnessGain;
    varying vec2 vUv;

    void main() {
      vec2 texel = 1.0 / resolution;
      vec4 center = texture2D(tDiffuse, vUv);

      if (sharpenAmount > 0.01) {
        vec4 top = texture2D(tDiffuse, vUv + vec2(0.0, texel.y));
        vec4 bottom = texture2D(tDiffuse, vUv - vec2(0.0, texel.y));
        vec4 left = texture2D(tDiffuse, vUv - vec2(texel.x, 0.0));
        vec4 right = texture2D(tDiffuse, vUv + vec2(texel.x, 0.0));

        vec4 neighborAvg = 0.25 * (top + bottom + left + right);
        vec4 detail = center - neighborAvg;
        center.rgb += detail.rgb * sharpenAmount * 1.25;
      }

      // Keep HDR values intact; OutputPass performs tone mapping and sRGB conversion once.
      gl_FragColor = vec4(max(center.rgb, vec3(0.0)), center.a);
    }
  `,
};

export interface TacticalPostProcessor {
  composer: EffectComposer;
  bloomPass: UnrealBloomPass;
  casPass: ShaderPass;
  smaaPass: SMAAPass;
  envMapTexture: THREE.Texture;
  applySettings: (
    settings: GraphicsSettings,
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    dirLight: THREE.DirectionalLight,
    pointLights: THREE.PointLight[]
  ) => { renderWidth: number; renderHeight: number; label: string };
}

/**
 * Generates a bright, high-luminance HDRI studio & daylight environment map using PMREMGenerator
 * so metallic guns, walls, floors, and armor plates are brightly illuminated from all angles.
 */
export function generatePbrEnvironmentMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  // Balanced slate-steel ambient background in the reflection probe
  envScene.background = new THREE.Color(0x283548);

  // Controlled overhead studio softboxes
  const skyPanelMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
  for (let i = -2; i <= 2; i++) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(12, 5), skyPanelMat);
    panel.position.set(i * 9, 18, 0);
    panel.rotation.x = Math.PI / 2;
    envScene.add(panel);
  }

  // Soft horizon fill ring
  const horizonMat = new THREE.MeshBasicMaterial({ color: 0x475569, side: THREE.DoubleSide });
  const horizonCylinder = new THREE.Mesh(
    new THREE.CylinderGeometry(28, 28, 10, 24, 1, true),
    horizonMat
  );
  horizonCylinder.position.set(0, 4, 0);
  envScene.add(horizonCylinder);

  // Subtle floor bounce light in probe
  const floorBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.MeshBasicMaterial({ color: 0x334155 })
  );
  floorBounce.position.set(0, -10, 0);
  floorBounce.rotation.x = -Math.PI / 2;
  envScene.add(floorBounce);

  // Cyan & Amber tactical rim reflectors for crisp metallic highlights
  const cyanStrip = new THREE.Mesh(
    new THREE.SphereGeometry(5, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  cyanStrip.position.set(-20, 8, -16);
  envScene.add(cyanStrip);

  const amberStrip = new THREE.Mesh(
    new THREE.SphereGeometry(5, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xff8833 })
  );
  amberStrip.position.set(20, 8, 16);
  envScene.add(amberStrip);

  const renderTarget = pmremGenerator.fromScene(envScene, 0.04);
  pmremGenerator.dispose();
  return renderTarget.texture;
}

/**
 * Creates a high-resolution procedural Normal Map for realistic micro-surface bumpiness on concrete/steel
 */
export function createHighResNormalMap(size = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = 'rgb(128, 128, 255)';
  ctx.fillRect(0, 0, size, size);

  const step = size / 8;
  for (let i = 0; i <= size; i += step) {
    ctx.strokeStyle = 'rgb(160, 160, 255)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();

    ctx.strokeStyle = 'rgb(96, 96, 245)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(i + 2, 0);
    ctx.lineTo(i + 2, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i + 2);
    ctx.lineTo(size, i + 2);
    ctx.stroke();
  }

  for (let i = 0; i < 3500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const nx = Math.floor(118 + Math.random() * 20);
    const ny = Math.floor(118 + Math.random() * 20);
    ctx.fillStyle = `rgb(${nx}, ${ny}, 253)`;
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  return tex;
}

export function createTacticalPostProcessor(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera
): TacticalPostProcessor {
  const envMapTexture = generatePbrEnvironmentMap(renderer);

  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.28,
    0.4,
    0.85
  );
  composer.addPass(bloomPass);

  const casPass = new ShaderPass(TacticalCasShader);
  composer.addPass(casPass);
  const smaaPass = new SMAAPass();
  composer.addPass(smaaPass);
  composer.addPass(new OutputPass());

  const applySettings = (
    settings: GraphicsSettings,
    rend: THREE.WebGLRenderer,
    scn: THREE.Scene,
    dirLight: THREE.DirectionalLight,
    pointLights: THREE.PointLight[]
  ) => {
    const w = window.innerWidth;
    const h = window.innerHeight;

    const maxRatio = settings.preset === '4k' ? 2.4 : 2.0;
    const effectivePixelRatio = Math.min(maxRatio, Math.max(0.55, settings.resolutionScale));

    rend.setPixelRatio(effectivePixelRatio);
    rend.setSize(w, h);

    const actualW = Math.round(w * effectivePixelRatio);
    const actualH = Math.round(h * effectivePixelRatio);

    composer.setPixelRatio(effectivePixelRatio);
    composer.setSize(w, h);

    // Tone Mapping & Exposure scaled by user brightness setting
    rend.toneMapping = THREE.ACESFilmicToneMapping;
    rend.toneMappingExposure = settings.toneMappingExposure * (settings.brightness || 1.0);

    // Keep balanced PBR environment map active
    scn.environment = settings.pbrEnvReflections ? envMapTexture : null;

    // Dynamic Shadows Configuration
    if (settings.shadowQuality === 'off') {
      rend.shadowMap.enabled = false;
      dirLight.castShadow = false;
    } else {
      rend.shadowMap.enabled = true;
      rend.shadowMap.type =
        settings.shadowQuality === 'ultra_4k' || settings.shadowQuality === 'high'
          ? THREE.PCFSoftShadowMap
          : THREE.PCFShadowMap;
      dirLight.castShadow = true;
      if (dirLight.shadow.mapSize.width !== settings.shadowMapSize) {
        dirLight.shadow.mapSize.set(settings.shadowMapSize, settings.shadowMapSize);
        if (dirLight.shadow.map) {
          dirLight.shadow.map.dispose();
          dirLight.shadow.map = null;
        }
      }
    }

    // Keep overhead floodlights active
    pointLights.forEach((pl, idx) => {
      pl.visible = settings.lightingMode === 'tactical_night' && idx < settings.maxLights;
    });

    // Bloom & CAS Sharpening + Brightness Gain
    bloomPass.enabled = settings.bloomEnabled;
    bloomPass.strength = settings.bloomStrength;
    smaaPass.enabled = settings.preset !== 'low';

    casPass.enabled = settings.sharpenCasEnabled;
    if (casPass.uniforms['resolution']) {
      casPass.uniforms['resolution'].value.set(actualW, actualH);
    }
    if (casPass.uniforms['sharpenAmount']) {
      casPass.uniforms['sharpenAmount'].value =
        settings.preset === '4k' ? 0.28 : settings.sharpenCasEnabled ? 0.2 : 0;
    }
    if (casPass.uniforms['brightnessGain']) {
      casPass.uniforms['brightnessGain'].value = settings.brightness || 1.0;
    }

    let resTag = 'HD';
    if (actualW >= 3840 && actualH >= 2160) resTag = '4K UHD';
    else if (actualW >= 2560 && actualH >= 1440) resTag = 'QHD';
    else if (actualW >= 1920 && actualH >= 1080) resTag = 'FULL HD';

    return {
      renderWidth: actualW,
      renderHeight: actualH,
      label: `${actualW}×${actualH} (${resTag})`,
    };
  };

  return {
    composer,
    bloomPass,
    casPass,
    smaaPass,
    envMapTexture,
    applySettings,
  };
}
