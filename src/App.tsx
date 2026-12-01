import { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { createGamepadReader, rumble } from './gamepad';
import { iniciarMenuControle } from './gamepadMenu';
import {
  TeamId,
  CharacterDeath,
  TEAMS,
  MAP_ID,
  MAPS,
  MapId,
  isMapId,
  canDamageTeam,
  EnemyClassId,
  FloatingDamage,
  GameModeId,
  GRAPHICS_PRESETS,
  GraphicsPresetId,
  GraphicsSettings,
  KillFeedEntry,
  NetworkPacket,
  PlayerHudTelemetry,
  RadarBlip,
  RemotePlayerState,
  SupplyRadarBlip,
  WEAPON_ORDER,
  WeaponId,
  WeaponRuntimeState,
  WEAPONS_CATALOG,
} from './types/game';
import { createWeaponViewmodel, WeaponViewmodelRig } from './engine/weaponModels';
import {
  ArenaCollider,
  createEnemyUnitMesh,
  EnemyMeshRig,
  SupplyStation,
} from './engine/arenaBuilder';
import { createTacticalPostProcessor } from './engine/graphicsPipeline';
import { NetworkStatus, TacticalNetworkManager } from './utils/networkManager';
import { soundEngine } from './utils/soundEngine';
import { DynamicCrosshair } from './components/DynamicCrosshair';
import { TacticalHud } from './components/TacticalHud';
import { ArmoryModal } from './components/ArmoryModal';
import { DeploymentLobby } from './components/DeploymentLobby';
import { getGroundHeight, getSpawnOnMap, MAP_PLAYER_LIMIT } from './engine/mapConfig';
import { buildMap } from './engine/mapBuilder';
import { createSkyTexture } from './engine/materials';
import { DeathScreen } from './components/DeathScreen';
import { createLivingSky, SUN_POSITION } from './engine/livingSky';
import { CorpseManager, CORPSE_LIFETIME_MS } from './engine/corpseManager';

interface EnemyInstance {
  id: string;
  enemyClass: EnemyClassId;
  team: TeamId;
  equippedWeapon: WeaponId;
  name: string;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  fireIntervalSec: number;
  fireCooldownSec: number;
  aimChargeSec: number;
  strafeDir: number;
  strafeTimerSec: number;
  velocity: THREE.Vector3;
  knockbackVel: THREE.Vector3;
  runCyclePhase: number;
  hitFlinch: number;
  rig: EnemyMeshRig;
  patrolOrigin: THREE.Vector3;
}

interface RemoteOperatorRigInstance {
  id: string;
  callsign: string;
  colorHex: number;
  weapon: WeaponId;
  team: TeamId;
  rig: EnemyMeshRig;
  targetPos: THREE.Vector3;
  targetYaw: number;
  runPhase: number;
}

interface EnemyProjectile {
  mesh: THREE.Mesh;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  damage: number;
  lifeSec: number;
  originPos: THREE.Vector3;
  attackerName: string;
}

interface VisualTracer {
  mesh: THREE.Object3D;
  material: THREE.Material & { opacity: number };
  lifeSec: number;
  maxLifeSec: number;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  lifeSec: number;
  maxLifeSec: number;
}

interface ShellCasingParticle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  rotSpeed: THREE.Vector3;
  lifeSec: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  lifeSec: number;
  maxLifeSec: number;
}

const INITIAL_WEAPONS_STATE: Record<WeaponId, WeaponRuntimeState> = {
  fal: { mag: WEAPONS_CATALOG.fal.magSize, reserve: WEAPONS_CATALOG.fal.maxReserve },
  parafal: { mag: WEAPONS_CATALOG.parafal.magSize, reserve: WEAPONS_CATALOG.parafal.maxReserve },
  pistol: { mag: WEAPONS_CATALOG.pistol.magSize, reserve: WEAPONS_CATALOG.pistol.maxReserve },
  rifle: { mag: WEAPONS_CATALOG.rifle.magSize, reserve: WEAPONS_CATALOG.rifle.maxReserve },
  shotgun: { mag: WEAPONS_CATALOG.shotgun.magSize, reserve: WEAPONS_CATALOG.shotgun.maxReserve },
  sniper: { mag: WEAPONS_CATALOG.sniper.magSize, reserve: WEAPONS_CATALOG.sniper.maxReserve },
};

export function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [selectedMap, setSelectedMap] = useState<MapId>(() => {
    const requested = new URLSearchParams(window.location.search).get('map');
    if (isMapId(requested)) return requested;
    try {
      const stored = localStorage.getItem('vanguard_map');
      if (isMapId(stored)) return stored;
    } catch { /* Storage is optional. */ }
    return MAP_ID;
  });
  const [audioVolume, setAudioVolume] = useState(0.55);
  const [echoEnabled, setEchoEnabled] = useState(true);
  const [endReason, setEndReason] = useState<'death' | 'timeout'>('death');
  const [defeatedBy, setDefeatedBy] = useState<string | null>(null);
  const [hasStarted, setHasStarted] = useState(false);
  const [teamSelectionOpen, setTeamSelectionOpen] = useState(false);
  const [localTeam, setLocalTeam] = useState<TeamId | null>(null);
  const [engineReady, setEngineReady] = useState(false);
  const [engineError, setEngineError] = useState<string | null>(null);
  const showLobby = !hasStarted || teamSelectionOpen;

  // UI & Modal states
  const [isArmoryOpen, setIsArmoryOpen] = useState<boolean>(false);
  const [armoryTab, setArmoryTab] = useState<'arsenal' | 'online' | 'graphics'>('arsenal');
  const [isGameOver, setIsGameOver] = useState<boolean>(false);
  const [isPointerLocked, setIsPointerLocked] = useState<boolean>(false);
  const [gameMode, setGameMode] = useState<GameModeId>(new URLSearchParams(window.location.search).has('room') ? 'online_pvp' : 'survival');
  const [graphicsSettings, setGraphicsSettings] = useState<GraphicsSettings>(() => ({
    ...GRAPHICS_PRESETS.high,
    resolutionScale: 1,
    autoAdaptFps: true,
  }));
  const [hudScale, setHudScale] = useState<number>(() => {
    try {
      const saved = window.localStorage.getItem('vanguard_hud_scale');
      if (saved) {
        const parsed = parseFloat(saved);
        if (!Number.isNaN(parsed) && parsed >= 0.7 && parsed <= 1.35) return parsed;
      }
    } catch { /* Keep the default when storage is unavailable. */ }
    return 1.0;
  });
  const [sensitivity, setSensitivity] = useState<number>(1.0);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  // Online Multiplayer States
  const [networkStatus, setNetworkStatus] = useState<NetworkStatus>('connecting');
  const [roomId, setRoomId] = useState<string>('VGD-1000');
  const [inviteUrl, setInviteUrl] = useState<string>('');
  const [localCallsign, setLocalCallsign] = useState<string>('GHOST-01');
  const [remotePlayersList, setRemotePlayersList] = useState<RemotePlayerState[]>([]);
  const [onlineBotsEnabled, setOnlineBotsEnabled] = useState<boolean>(false);

  const [killFeed, setKillFeed] = useState<KillFeedEntry[]>([]);
  const [floatingDamages, setFloatingDamages] = useState<FloatingDamage[]>([]);

  const [telemetry, setTelemetry] = useState<PlayerHudTelemetry>({
    hp: 100,
    maxHp: 100,
    armor: 100,
    maxArmor: 100,
    stamina: 100,
    activeWeapon: 'parafal',
    weaponsState: {
      pistol: { ...INITIAL_WEAPONS_STATE.pistol },
      rifle: { ...INITIAL_WEAPONS_STATE.rifle },
      shotgun: { ...INITIAL_WEAPONS_STATE.shotgun },
      sniper: { ...INITIAL_WEAPONS_STATE.sniper },
      parafal: { ...INITIAL_WEAPONS_STATE.parafal },
      fal: { ...INITIAL_WEAPONS_STATE.fal },
    },
    isReloading: false,
    reloadProgress: 0,
    isAds: false,
    isSprinting: false,
    isCrouching: false,
    isInspecting: false,
    currentSpreadPx: 10,
    wave: 1,
    enemiesRemaining: 0,
    score: 0,
    kills: 0,
    deaths: 0,
    headshots: 0,
    shotsFired: 0,
    shotsHit: 0,
    streak: 0,
    damageFlashAlpha: 0,
    damageDirectionRad: null,
    hitmarkerState: 'none',
    radarBlips: [],
    supplyBlips: [],
    compassHeadingDeg: 0,
    modeTimerSec: 90,
    waveAnnouncement: 'MORRO DO SOL // ESCOLHA SEU TIME',
    supplyMessage: null,
    targetDistanceMeters: null,
    targetName: null,
    targetHpRatio: null,
    fps: 60,
    renderResolutionLabel: '1920×1080 (FULL HD)',
    lowFpsWarning: false,
  });

  // Mutable simulation ref for 60fps Three.js loop
  const simRef = useRef({
    mapId: selectedMap,
    deathInfo: null as CharacterDeath | null,
    deathBornAt: 0,
    eyeHeight: 1.72,
    team: null as TeamId | null,
    deployed: false,
    inLobby: true,
    isRespawning: false,
    hp: 100,
    maxHp: 100,
    armor: 100,
    maxArmor: 100,
    stamina: 100,
    lastDamageTakenTime: 0,
    activeWeapon: 'parafal' as WeaponId,
    weaponsState: {
      pistol: { ...INITIAL_WEAPONS_STATE.pistol },
      rifle: { ...INITIAL_WEAPONS_STATE.rifle },
      shotgun: { ...INITIAL_WEAPONS_STATE.shotgun },
      sniper: { ...INITIAL_WEAPONS_STATE.sniper },
      parafal: { ...INITIAL_WEAPONS_STATE.parafal },
      fal: { ...INITIAL_WEAPONS_STATE.fal },
    } as Record<WeaponId, WeaponRuntimeState>,
    isReloading: false,
    reloadStartTime: 0,
    isAds: false,
    isSprinting: false,
    isCrouching: false,
    isInspecting: false,
    inspectTimerSec: 0,
    isTriggerHeld: false,
    semiShotConsumed: false,
    lastShotTimeMs: 0,
    dynamicSpread: 0.01,
    weaponKickZ: 0,
    weaponKickPitch: 0,
    slideKickZ: 0,
    equipTransition: 0,
    bobPhase: 0,

    // Player 3D transform & physics
    playerPos: new THREE.Vector3(-2, 1.72, 51),
    playerVel: new THREE.Vector3(0, 0, 0),
    yaw: 0,
    pitch: 0,
    isGrounded: true,
    keys: {} as Record<string, boolean>,
    isDraggingLook: false,
    lastMouseX: 0,
    lastMouseY: 0,

    // Combat metrics
    wave: 1,
    score: 0,
    kills: 0,
    deaths: 0,
    headshots: 0,
    shotsFired: 0,
    shotsHit: 0,
    streak: 0,
    lastKillTime: 0,
    damageFlashAlpha: 0,
    damageDirectionRad: null as number | null,
    hitmarkerState: 'none' as 'none' | 'hit' | 'headshot' | 'kill',
    hitmarkerTimerSec: 0,
    modeTimerSec: 90,
    waveAnnouncement:
      'MORRO DO SOL // FOGO AMIGO DESATIVADO' as string | null,
    waveAnnouncementTimerSec: 3.8,
    supplyMessage: null as string | null,
    supplyMessageTimerSec: 0,

    // Graphics & FPS Telemetry
    graphicsSettings: { ...GRAPHICS_PRESETS.high, resolutionScale: 1, autoAdaptFps: true } as GraphicsSettings,
    fps: 60,
    renderResolutionLabel: '1920×1080 (FULL HD)',
    lowFpsWarning: false,

    // Online Networking
    performanceGraceUntil: 0,
    onlineBotsEnabled: false,
    netManager: null as TacticalNetworkManager | null,

    // Settings
    gameMode: gameMode as GameModeId,
    sensitivity: 1.0,
    isPaused: true,
    isGameOver: false,

    // Actions exposed to React UI
    switchWeaponFn: (_wId: WeaponId) => {},
    triggerReloadFn: () => {},
    fireSingleShotFn: () => {},
    restartMissionFn: (_mode?: GameModeId) => {},
    resupplyAllFn: () => {},
    applyGraphicsFn: (_settings: GraphicsSettings) => {},
    respawnOnlinePlayerFn: () => {},
    leaveMissionFn: () => {},
  });

  useEffect(() => { soundEngine.setVolume(audioVolume); }, [audioVolume]);
  useEffect(() => { soundEngine.setEchoEnabled(echoEnabled); }, [echoEnabled]);

  useEffect(() => {
    simRef.current.sensitivity = sensitivity;
  }, [sensitivity]);

  useEffect(() => {
    simRef.current.inLobby = showLobby;
    simRef.current.isPaused = isArmoryOpen || isGameOver || showLobby;
    if (simRef.current.isPaused) {
      simRef.current.keys = {};
      simRef.current.isTriggerHeld = false;
      simRef.current.isAds = false;
    }
  }, [isArmoryOpen, isGameOver, showLobby]);

  const handleChangeHudScale = useCallback((newScale: number) => {
    const clamped = Math.max(0.7, Math.min(1.35, Number(newScale.toFixed(2))));
    setHudScale(clamped);
    try {
      window.localStorage.setItem('vanguard_hud_scale', String(clamped));
    } catch { /* HUD sizing still works without persistence. */ }
  }, []);

  // Setup Three.js Engine, 4K PBR Post-Processing, Physics & Online Networking
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    setEngineReady(false);
    simRef.current.mapId = selectedMap;
    const groundAt = (x: number, z: number) => getGroundHeight(selectedMap, x, z);
    soundEngine.setEnvironment(selectedMap);
    void soundEngine.preload();
    let disposed = false;
    const timers = new Set<number>();
    const setTimeout = (callback: () => void, delay: number) => {
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        if (!disposed) callback();
      }, delay);
      timers.add(timer);
      return timer;
    };

    const scene = new THREE.Scene();
    const skyColor = new THREE.Color(0xa8bbc0);
    scene.background = skyColor;
    const sceneFog = new THREE.FogExp2(0xa8bbc0, 0.0028);
    scene.fog = sceneFog;
    const daySky = createSkyTexture();
    const nightSky = createSkyTexture(true);

    const camera = new THREE.PerspectiveCamera(
      74,
      window.innerWidth / window.innerHeight,
      0.08,
      650
    );
    camera.rotation.order = 'YXZ';
    camera.position.copy(simRef.current.playerPos);
    scene.add(camera);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    } catch {
      setEngineError('Não foi possível iniciar o 3D. Ative a aceleração de hardware ou tente outro navegador.');
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setSize(window.innerWidth, window.innerHeight);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Balanced Multi-Directional Tactical Lighting Setup (Clear visibility without glare)
    const ambientLight = new THREE.AmbientLight(0xcbd5e1, 1.25);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xd3e7f4, 0x8b745b, 1.05);
    scene.add(hemiLight);

    // Primary Key Sun/Stadium Light
    const dirLight = new THREE.DirectionalLight(0xffe0b5, 1.65);
    dirLight.position.copy(SUN_POSITION).normalize().multiplyScalar(100);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 1;
    dirLight.shadow.camera.far = 160;
    const d = 75;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    dirLight.shadow.bias = -0.0003;
    dirLight.shadow.normalBias = 0.04;
    scene.add(dirLight);

    // Secondary Counter-Fill Directional Light from opposite quadrant
    const fillDirLight = new THREE.DirectionalLight(0xbae6fd, 0.85);
    fillDirLight.position.set(-34, 40, 60);
    scene.add(fillDirLight);

    // Subtle First-Person Weapon Viewmodel Fill Light attached to camera
    const viewmodelFillLight = new THREE.PointLight(0xe2e8f0, 1.1, 12, 1.2);
    viewmodelFillLight.position.set(0.15, 0.25, 0.2);
    camera.add(viewmodelFillLight);

    // Muzzle flash dynamic point light attached to camera
    const muzzleLight = new THREE.PointLight(0xff7700, 0, 12);
    muzzleLight.position.set(0.2, -0.1, -0.8);
    camera.add(muzzleLight);

    // Build Expanded 160m x 160m 3D Arena with 18 Supply Stations
    const {
      arenaGroup,
      colliders,
      raycastTargets,
      supplyStations,
      arenaPointLights,
      pbrMaterials,
      normalMapTex,
    }: {
      arenaGroup: THREE.Group;
      colliders: ArenaCollider[];
      raycastTargets: THREE.Object3D[];
      supplyStations: SupplyStation[];
      arenaPointLights: THREE.PointLight[];
      pbrMaterials: THREE.MeshStandardMaterial[];
      normalMapTex: THREE.CanvasTexture;
    } = buildMap(selectedMap);
    scene.add(arenaGroup);
    const livingSky = createLivingSky();
    scene.add(livingSky.root);

    // Create 4K / Full HD Post-Processing Pipeline
    const postProcessor = createTacticalPostProcessor(renderer, scene, camera);

    const applyGraphicsConfig = (newSettings: GraphicsSettings) => {
      simRef.current.graphicsSettings = newSettings;
      simRef.current.performanceGraceUntil = performance.now() + 5000;
      pbrMaterials.forEach((mat) => {
        mat.normalMap = newSettings.normalMapsEnabled ? (mat.userData.normalMap || normalMapTex) : null;
        mat.needsUpdate = true;
      });

      if (newSettings.lightingMode === 'tactical_night') {
        skyColor.setHex(0x20354b);
        sceneFog.color.setHex(0x26394b);
        sceneFog.density = 0.0035;
        ambientLight.intensity = 0.9;
        hemiLight.intensity = 0.9;
        dirLight.intensity = 1.2;
        fillDirLight.intensity = 0.5;
        viewmodelFillLight.intensity = 0.8;
      } else {
        const daylight = newSettings.lightingMode === 'daylight';
        skyColor.setHex(daylight ? 0xadc6d3 : 0xb1bcb9);
        sceneFog.color.copy(skyColor);
        sceneFog.density = 0.0025;
        ambientLight.intensity = daylight ? 1.05 : 0.9;
        hemiLight.intensity = 1.3;
        dirLight.intensity = daylight ? 2.4 : 2.0;
        fillDirLight.intensity = 0.6;
        viewmodelFillLight.intensity = 0.65;
      }

      scene.background = newSettings.lightingMode === 'tactical_night' ? nightSky : daySky;
      livingSky.setNight(newSettings.lightingMode === 'tactical_night');
      const resInfo = postProcessor.applySettings(
        newSettings,
        renderer,
        scene,
        dirLight,
        arenaPointLights
      );
      simRef.current.renderResolutionLabel = resInfo.label;
    };

    applyGraphicsConfig(simRef.current.graphicsSettings);
    simRef.current.applyGraphicsFn = applyGraphicsConfig;

    // Build all 4 3D Weapon Viewmodels and attach to Camera
    const weaponRigs: Record<WeaponId, WeaponViewmodelRig> = {
      pistol: createWeaponViewmodel('pistol'),
      rifle: createWeaponViewmodel('rifle'),
      shotgun: createWeaponViewmodel('shotgun'),
      sniper: createWeaponViewmodel('sniper'),
      parafal: createWeaponViewmodel('parafal'),
      fal: createWeaponViewmodel('fal'),
    };
    WEAPON_ORDER.forEach((wId) => {
      weaponRigs[wId].root.visible = wId === simRef.current.activeWeapon;
      camera.add(weaponRigs[wId].root);
    });

    // Collections for AI enemies, Remote Online Players, projectiles, tracers, shells, shockwaves & particles
    const enemies: EnemyInstance[] = [];
    const remoteOperatorRigs = new Map<string, RemoteOperatorRigInstance>();
    const enemyProjectiles: EnemyProjectile[] = [];
    const tracers: VisualTracer[] = [];
    const sparks: SparkParticle[] = [];
    const shellCasings: ShellCasingParticle[] = [];
    const shockwaves: ShockwaveRing[] = [];
    const bulletDecals: THREE.Mesh[] = [];

    const raycaster = new THREE.Raycaster();
    const losRaycaster = new THREE.Raycaster();

    // Helper: Spawn Ejected 3D Brass/Cyan Shell Casing on Weapon Fire
    const spawnShellCasing = (weaponId: WeaponId) => {
      const isEnergy = weaponId === 'sniper' || weaponId === 'pistol';
      const shellGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.042, 6);
      const shellMat = new THREE.MeshStandardMaterial({
        color: isEnergy ? 0x38bdf8 : 0xf59e0b,
        metalness: 0.85,
        roughness: 0.2,
      });
      const shellMesh = new THREE.Mesh(shellGeo, shellMat);

      // Eject from right side of camera viewmodel
      const rightDir = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      const upDir = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
      const forwardDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);

      const startPos = camera.position
        .clone()
        .addScaledVector(rightDir, 0.22)
        .addScaledVector(upDir, -0.14)
        .addScaledVector(forwardDir, 0.35);

      shellMesh.position.copy(startPos);
      scene.add(shellMesh);

      const ejectVel = new THREE.Vector3()
        .addScaledVector(rightDir, 2.2 + Math.random() * 1.2)
        .addScaledVector(upDir, 1.8 + Math.random() * 1.0)
        .addScaledVector(forwardDir, -0.6 + Math.random() * 0.5);

      shellCasings.push({
        mesh: shellMesh,
        velocity: ejectVel,
        rotSpeed: new THREE.Vector3(
          (Math.random() - 0.5) * 28,
          (Math.random() - 0.5) * 28,
          (Math.random() - 0.5) * 28
        ),
        lifeSec: 2.2,
      });

      if (shellCasings.length > 35) {
        const oldest = shellCasings.shift();
        if (oldest) scene.remove(oldest.mesh);
      }
    };

    // Helper: Spawn Expanding 3D Ballistic Impact Shockwave Ring
    const spawnImpactShockwave = (point: THREE.Vector3, normal: THREE.Vector3, colorHex: number) => {
      const ringGeo = new THREE.RingGeometry(0.04, 0.14, 16);
      const ringMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.position.copy(point).addScaledVector(normal, 0.02);
      ringMesh.lookAt(point.clone().add(normal));
      scene.add(ringMesh);
      shockwaves.push({
        mesh: ringMesh,
        material: ringMat,
        lifeSec: 0.22,
        maxLifeSec: 0.22,
      });
    };

    // Helper: Spawn 3D Impact Sparks
    const spawnSparks = (pos: THREE.Vector3, colorHex: number, count: number, speedScale = 1) => {
      const scaledCount = Math.max(
        1,
        Math.round(count * simRef.current.graphicsSettings.particleDensity)
      );
      const geo = new THREE.BoxGeometry(0.055, 0.055, 0.055);
      for (let i = 0; i < scaledCount; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: colorHex });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(pos);
        const vel = new THREE.Vector3(
          (Math.random() - 0.5) * 6.5 * speedScale,
          (Math.random() * 4.8 + 1.4) * speedScale,
          (Math.random() - 0.5) * 6.5 * speedScale
        );
        scene.add(mesh);
        sparks.push({
          mesh,
          velocity: vel,
          lifeSec: 0.35 + Math.random() * 0.25,
          maxLifeSec: 0.5,
        });
      }
    };

    // Helper: Spawn High-Quality Volumetric 3D Ballistic Tracer Beam
    const spawnTracer = (
      start: THREE.Vector3,
      end: THREE.Vector3,
      colorStr: string,
      thickness = 0.018
    ) => {
      const dist = start.distanceTo(end);
      if (dist < 0.2) return;

      const beamGeo = new THREE.CylinderGeometry(thickness, thickness * 0.65, dist, 6);
      beamGeo.rotateX(Math.PI / 2);
      const beamMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(colorStr),
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      });
      const beamMesh = new THREE.Mesh(beamGeo, beamMat);
      const mid = start.clone().lerp(end, 0.5);
      beamMesh.position.copy(mid);
      beamMesh.lookAt(end);
      scene.add(beamMesh);

      tracers.push({
        mesh: beamMesh,
        material: beamMat,
        lifeSec: 0.16,
        maxLifeSec: 0.16,
      });
    };

    // Helper: Spawn Bullet Hole Decal on Environment
    const spawnBulletDecal = (point: THREE.Vector3, normal: THREE.Vector3, colorHex: number) => {
      const decalGeo = new THREE.CircleGeometry(0.07, 8);
      const decalMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
      const decal = new THREE.Mesh(decalGeo, decalMat);
      decal.position.copy(point).addScaledVector(normal, 0.015);
      const targetLook = point.clone().add(normal);
      decal.lookAt(targetLook);
      scene.add(decal);
      bulletDecals.push(decal);
      if (bulletDecals.length > 55) {
        const old = bulletDecals.shift();
        if (old) scene.remove(old);
      }
    };

    // Helper: Update Enemy Health Bar Fill & Dynamic Color (Emerald -> Amber -> Crimson)
    const updateEnemyHealthBarVisual = (rig: EnemyMeshRig, hp: number, maxHp: number) => {
      const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
      rig.hpBarFill.scale.x = Math.max(0.001, ratio);
      rig.hpBarFill.position.x = -0.64 * (1 - ratio);

      if (ratio > 0.55) {
        rig.hpBarMat.color.setHex(0x10b981); // Emerald Green
      } else if (ratio > 0.26) {
        rig.hpBarMat.color.setHex(0xf59e0b); // Tactical Amber
      } else {
        rig.hpBarMat.color.setHex(0xff1e42); // Critical Crimson
      }
    };

    // Helper: Clear all AI enemies
    const clearAllEnemies = () => {
      while (enemies.length > 0) {
        const e = enemies.pop()!;
        scene.remove(e.rig.root);
      }
      while (enemyProjectiles.length > 0) {
        const p = enemyProjectiles.pop()!;
        scene.remove(p.mesh);
      }
    };

    // Helper: Check Circle vs AABB Colliders (Expanded 156m x 156m Arena)
    const resolvePositionCollision = (pos: THREE.Vector3, radius: number) => {
      const limit = MAP_PLAYER_LIMIT;
      pos.x = Math.max(-limit, Math.min(limit, pos.x));
      pos.z = Math.max(-limit, Math.min(limit, pos.z));

      for (const col of colliders) {
        if (col.height < 0.4) continue;

        const closestX = Math.max(col.minX, Math.min(pos.x, col.maxX));
        const closestZ = Math.max(col.minZ, Math.min(pos.z, col.maxZ));
        const dx = pos.x - closestX;
        const dz = pos.z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          if (distSq < 0.000001) {
            const exits = [
              { distance: pos.x - col.minX, x: col.minX - radius, z: pos.z },
              { distance: col.maxX - pos.x, x: col.maxX + radius, z: pos.z },
              { distance: pos.z - col.minZ, x: pos.x, z: col.minZ - radius },
              { distance: col.maxZ - pos.z, x: pos.x, z: col.maxZ + radius },
            ].sort((a, b) => a.distance - b.distance);
            pos.x = exits[0].x;
            pos.z = exits[0].z;
            continue;
          }
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          pos.x += (dx / dist) * overlap;
          pos.z += (dz / dist) * overlap;
        }
      }
    };

    const corpses = new CorpseManager(scene, groundAt, resolvePositionCollision);
    const remoteDeathTimes = new Map<string, number>();
    const spawnRemoteCorpse = (death: CharacterDeath) => {
      const ageMs = Math.max(0, death.ageMs ?? Date.now() - death.occurredAt);
      if (ageMs >= CORPSE_LIFETIME_MS || corpses.has(death.id)) return;
      corpses.spawn({
        id: death.id, position: new THREE.Vector3(...death.position), yaw: death.yaw,
        weapon: death.weapon, team: death.team, ageMs,
      });
    };

    const syncPlayerHud = () => {
      const sim = simRef.current;
      const weaponsState = Object.fromEntries(WEAPON_ORDER.map(id => [id, { ...sim.weaponsState[id] }])) as Record<WeaponId, WeaponRuntimeState>;
      setTelemetry(previous => ({
        ...previous, hp: sim.hp, armor: sim.armor, stamina: sim.stamina,
        activeWeapon: sim.activeWeapon, weaponsState,
        kills: sim.kills, deaths: sim.deaths, score: sim.score, wave: sim.wave,
        headshots: sim.headshots, shotsFired: sim.shotsFired, shotsHit: sim.shotsHit,
        isReloading: sim.isReloading, isAds: sim.isAds, isCrouching: sim.isCrouching,
        isSprinting: false, reloadProgress: 0, hitmarkerState: sim.hitmarkerState,
        compassHeadingDeg: (((-sim.yaw * 180) / Math.PI) % 360 + 360) % 360,
        enemiesRemaining: enemies.length, waveAnnouncement: sim.waveAnnouncement,
        damageFlashAlpha: sim.damageFlashAlpha,
      }));
    };

    const finishRound = (reason: 'death' | 'timeout', killer: string | null = null) => {
      const sim = simRef.current;
      if (sim.isGameOver || !sim.deployed) return;
      sim.isGameOver = true;
      sim.isPaused = true;
      sim.isRespawning = false;
      sim.isTriggerHeld = false;
      sim.isReloading = false;
      sim.isAds = false;
      sim.keys = {};
      sim.playerVel.set(0, 0, 0);
      if (reason === 'death') {
        sim.hp = 0;
        sim.deaths += 1;
        sim.deathBornAt = performance.now();
        const playerId = sim.netManager?.localPlayerId || 'local-player';
        sim.deathInfo = {
          id: `${playerId}-${Date.now()}-${sim.deaths}`,
          playerId, occurredAt: Date.now(), team: sim.team!, weapon: sim.activeWeapon,
          ageMs: 0,
          yaw: sim.yaw + Math.PI,
          position: [sim.playerPos.x, groundAt(sim.playerPos.x, sim.playerPos.z), sim.playerPos.z],
        };
        corpses.spawn({ id: sim.deathInfo.id, position: new THREE.Vector3(...sim.deathInfo.position), yaw: sim.deathInfo.yaw, weapon: sim.activeWeapon, team: sim.team! });
        publishState();
      }
      timers.forEach(timer => window.clearTimeout(timer));
      timers.clear();
      WEAPON_ORDER.forEach(id => {
        weaponRigs[id].root.visible = false;
        weaponRigs[id].muzzleFlashGroup.visible = false;
      });
      muzzleLight.intensity = 0;
      soundEngine.playDeath();
      if (document.pointerLockElement) document.exitPointerLock();
      setEndReason(reason);
      setDefeatedBy(killer);
      setIsArmoryOpen(false);
      setIsGameOver(true);
      syncPlayerHud();
    };

    // Helper: Respawn local player at a tactical perimeter point
    const respawnOnlinePlayer = () => {
      const sim = simRef.current;
      if (!sim.deployed || !sim.team) return;
      const spawn = getSpawnOnMap(selectedMap, sim.team, Math.floor(Math.random() * 3));
      const pt = new THREE.Vector3(spawn.x, spawn.y, spawn.z);
      sim.yaw = spawn.yaw;
      sim.pitch = 0;
      sim.isRespawning = false;
      sim.deathInfo = null;
      sim.playerPos.copy(pt);
      sim.eyeHeight = 1.72;
      sim.isGrounded = true;
      sim.isPaused = false;
      sim.isCrouching = false;
      sim.isAds = false;
      sim.keys = {};
      sim.playerVel.set(0, 0, 0);
      sim.hp = sim.maxHp;
      sim.armor = sim.maxArmor;
      sim.stamina = 100;
      sim.dynamicSpread = 0;
      sim.weaponKickZ = 0;
      sim.weaponKickPitch = 0;
      sim.isInspecting = false;
      sim.hitmarkerState = 'none';
      while (enemyProjectiles.length > 0) {
        const projectile = enemyProjectiles.pop()!;
        scene.remove(projectile.mesh);
      }
      sim.isReloading = false;
      sim.isGameOver = false;
      WEAPON_ORDER.forEach((wId) => {
        sim.weaponsState[wId].mag = WEAPONS_CATALOG[wId].magSize;
        sim.weaponsState[wId].reserve = WEAPONS_CATALOG[wId].maxReserve;
      });
      setIsGameOver(false);
      sim.damageFlashAlpha = 0;
      sim.waveAnnouncement = 'OPERADOR PRONTO / DE VOLTA À PARTIDA';
      sim.waveAnnouncementTimerSec = 2;
      syncPlayerHud();

      if (sim.netManager) {
        sim.netManager.sendPacket({
          type: 'respawn_event',
          playerId: sim.netManager.localPlayerId,
          x: pt.x,
          y: pt.y,
          z: pt.z,
        });
      }
    };
    simRef.current.respawnOnlinePlayerFn = respawnOnlinePlayer;

    // Setup Online Multiplayer Network Manager (MQTT WebSocket Relay + WebRTC P2P + BroadcastChannel)
    const netManager = new TacticalNetworkManager({
      onStatusChange: (status, rId) => {
        setNetworkStatus(status);
        setRoomId(rId);
        setInviteUrl(netManager.getInviteUrl());
        setLocalCallsign(netManager.localCallsign);
      },
      onPlayersUpdate: (playersMap) => {
        const list = Array.from(playersMap.values());
        setRemotePlayersList(list);

        const activePlayers = list.filter(player => player.deployed && player.team && player.mapId === selectedMap && simRef.current.gameMode === 'online_pvp');
        const activeIds = new Set(activePlayers.map((p) => p.id));
        if (simRef.current.deployed && !simRef.current.inLobby && simRef.current.gameMode === 'online_pvp') {
          for (const player of list) {
            if (player.mapId !== selectedMap || player.hp > 0 || !player.team) continue;
            const fallbackId = `${player.id}-death-${player.deaths}`;
            if (!remoteDeathTimes.has(fallbackId)) remoteDeathTimes.set(fallbackId, Date.now());
            spawnRemoteCorpse(player.death || {
              id: fallbackId, playerId: player.id, team: player.team, weapon: player.weapon,
              yaw: player.yaw + Math.PI, position: [player.x, groundAt(player.x, player.z), player.z],
              occurredAt: remoteDeathTimes.get(fallbackId)!,
            });
          }
        }

        remoteOperatorRigs.forEach((rigInst, id) => {
          if (!activeIds.has(id)) {
            scene.remove(rigInst.rig.root);
            remoteOperatorRigs.delete(id);
          }
        });

        activePlayers.forEach((rp) => {
          let rigInst = remoteOperatorRigs.get(rp.id);
          if (
            !rigInst ||
            rigInst.callsign !== rp.callsign ||
            rigInst.weapon !== rp.weapon ||
            rigInst.team !== rp.team
          ) {
            if (rigInst) {
              scene.remove(rigInst.rig.root);
            }
            const newRig = createEnemyUnitMesh(
              rp.id,
              'operator_pvp',
              rp.callsign,
              TEAMS[rp.team!].colorHex,
              rp.weapon || 'parafal',
              rp.team!
            );
            newRig.root.position.set(rp.x, Math.max(0, rp.y - (rp.isCrouching ? 1.12 : 1.72)), rp.z);
            scene.add(newRig.root);
            rigInst = {
              id: rp.id,
              callsign: rp.callsign,
              colorHex: TEAMS[rp.team!].colorHex,
              team: rp.team!,
              weapon: rp.weapon || 'rifle',
              rig: newRig,
              targetPos: new THREE.Vector3(rp.x, Math.max(groundAt(rp.x, rp.z), rp.y - (rp.isCrouching ? 1.12 : 1.72)), rp.z),
              targetYaw: rp.yaw + Math.PI,
              runPhase: 0,
            };
            remoteOperatorRigs.set(rp.id, rigInst);
          } else {
            rigInst.targetPos.set(rp.x, Math.max(0, rp.y - (rp.isCrouching ? 1.12 : 1.72)), rp.z);
            rigInst.targetYaw = rp.yaw + Math.PI;
            updateEnemyHealthBarVisual(rigInst.rig, rp.hp, rp.maxHp);
          }
          rigInst.rig.root.visible = rp.hp > 0;
          rigInst.rig.root.scale.y = rp.isCrouching ? 0.72 : 1;
        });
      },
      onPacket: (packet: NetworkPacket) => {
        const sim = simRef.current;
        if (!sim.deployed || sim.inLobby || sim.gameMode !== 'online_pvp') return;
        if (packet.type === 'shot_fired') {
          const start = new THREE.Vector3(...packet.origin);
          const end = new THREE.Vector3(...packet.target);
          spawnTracer(start, end, packet.color, packet.weapon === 'sniper' ? 0.032 : 0.018);
          const offset = start.clone().sub(sim.playerPos);
          const distance = offset.length();
          soundEngine.playWeaponFire(packet.weapon, { distance, pan: (offset.x * Math.cos(sim.yaw) - offset.z * Math.sin(sim.yaw)) / Math.max(1, distance) });
        } else if (
          packet.type === 'damage_event' &&
          packet.victimId === netManager.localPlayerId
        ) {
          const attacker = netManager.remotePlayers.get(packet.attackerId);
          if (sim.isGameOver || sim.hp <= 0 || !attacker?.deployed || attacker.mapId !== selectedMap || attacker.team !== packet.attackerTeam || !canDamageTeam(attacker.team, sim.team)) return;
          sim.lastDamageTakenTime = performance.now();
          soundEngine.playPlayerHit();

          const armorAbsorb = Math.min(sim.armor, packet.damage * 0.38);
          sim.armor = Math.max(0, sim.armor - armorAbsorb);
          const remDmg = packet.damage - armorAbsorb * 0.55;
          sim.hp = Math.max(0, sim.hp - remDmg);
          sim.damageFlashAlpha = 0.82;

          if (sim.hp <= 0) {
            sim.isTriggerHeld = false;
            const dist = Math.round(Math.hypot(attacker.x - sim.playerPos.x, attacker.z - sim.playerPos.z));
            finishRound('death', packet.attackerCallsign);
            netManager.sendPacket({
              type: 'kill_event',
              killerId: packet.attackerId,
              killerCallsign: packet.attackerCallsign,
              victimId: netManager.localPlayerId,
              victimCallsign: netManager.localCallsign,
              weaponCode: WEAPONS_CATALOG[packet.weapon].code,
              isHeadshot: packet.isHeadshot,
              distanceMeters: dist,
              death: sim.deathInfo || undefined,
            });

            const kfEntry: KillFeedEntry = {
              id: `kf-pvp-${Date.now()}`,
              killerName: packet.attackerCallsign,
              weaponCode: WEAPONS_CATALOG[packet.weapon].code,
              enemyName: `${netManager.localCallsign} (VOCÊ)`,
              isHeadshot: packet.isHeadshot,
              points: 0,
              distanceMeters: dist,
              timestamp: Date.now(),
              isPvP: true,
            };
            setKillFeed((prev) => [kfEntry, ...prev.slice(0, 5)]);

          }
        } else if (packet.type === 'kill_event') {
          if (packet.death && packet.victimId !== netManager.localPlayerId) spawnRemoteCorpse(packet.death);
          const victim = netManager.remotePlayers.get(packet.victimId);
          if (packet.killerId === netManager.localPlayerId && victim && canDamageTeam(sim.team, victim.team)) {
            const pts = packet.isHeadshot ? 350 : 200;
            sim.kills += 1;
            sim.score += pts;
            sim.streak += 1;
            if (packet.isHeadshot) sim.headshots += 1;
            sim.hitmarkerState = 'kill';
            sim.hitmarkerTimerSec = 0.35;
            soundEngine.playHitmarker(packet.isHeadshot, true);

            const kfEntry: KillFeedEntry = {
              id: `kf-pvp-${Date.now()}-${Math.random()}`,
              killerName: 'VOCÊ',
              weaponCode: packet.weaponCode,
              enemyName: packet.victimCallsign,
              isHeadshot: packet.isHeadshot,
              points: pts,
              distanceMeters: packet.distanceMeters,
              timestamp: Date.now(),
              isPvP: true,
            };
            setKillFeed((prev) => [kfEntry, ...prev.slice(0, 5)]);
          } else if (packet.victimId !== netManager.localPlayerId) {
            const kfEntry: KillFeedEntry = {
              id: `kf-pvp-${Date.now()}-${Math.random()}`,
              killerName: packet.killerCallsign,
              weaponCode: packet.weaponCode,
              enemyName: packet.victimCallsign,
              isHeadshot: packet.isHeadshot,
              points: 0,
              distanceMeters: packet.distanceMeters,
              timestamp: Date.now(),
              isPvP: true,
            };
            setKillFeed((prev) => [kfEntry, ...prev.slice(0, 5)]);
          }
        }
      },
    });

    netManager.mapId = selectedMap;
    simRef.current.netManager = netManager;
    netManager.joinOrCreateRoom();

    // Helper: Spawn Wave of Enemies with Random Weapons in Hands & Running Physics
    const spawnWave = (waveNum: number, mode: GameModeId) => {
      clearAllEnemies();
      if (!simRef.current.team || !simRef.current.deployed) return;
      const enemyTeam: TeamId = simRef.current.team === 'policia' ? 'favela' : 'policia';

      if (mode === 'online_pvp' && !simRef.current.onlineBotsEnabled) {
        simRef.current.waveAnnouncement = `ARENA PVP ONLINE // AGUARDANDO COMBATE ENTRE OPERADORES`;
        simRef.current.waveAnnouncementTimerSec = 2.8;
        return;
      }

      if (mode === 'range') {
        const rangeConfigs = [
          { x: -2, z: 30, speed: 0 }, { x: 2, z: 20, speed: 0 },
          { x: -2, z: 10, speed: 0 }, { x: 2, z: 0, speed: 0 },
          { x: -2, z: -10, speed: 0 }, { x: 2, z: -25, speed: 0 },
          { x: 0, z: -40, speed: 0 },
        ];
        rangeConfigs.forEach((rc, idx) => {
          const id = `target-${waveNum}-${idx}-${Date.now()}`;
          const randomWep = WEAPON_ORDER[idx % WEAPON_ORDER.length];
          const rig = createEnemyUnitMesh(id, 'target', undefined, undefined, randomWep);
          resolvePositionCollision(new THREE.Vector3(rc.x, 0, rc.z), 0.75);
          rig.root.position.set(rc.x, groundAt(rc.x, rc.z), rc.z);
          scene.add(rig.root);

          enemies.push({
            id,
            enemyClass: 'target',
            team: enemyTeam,
            equippedWeapon: randomWep,
            name: `ALVO BALÍSTICO #0${idx + 1}`,
            hp: 100,
            maxHp: 100,
            speed: rc.speed,
            damage: 0,
            fireIntervalSec: 999,
            fireCooldownSec: 999,
            aimChargeSec: 0,
            strafeDir: idx % 2 === 0 ? 1 : -1,
            strafeTimerSec: 2.0,
            velocity: new THREE.Vector3(),
            knockbackVel: new THREE.Vector3(),
            runCyclePhase: Math.random() * Math.PI * 2,
            hitFlinch: 0,
            rig,
            patrolOrigin: new THREE.Vector3(rc.x, 0, rc.z),
          });
        });

        simRef.current.waveAnnouncement = `LABORATÓRIO BALÍSTICO // ALVOS MÓVEIS COM BARRA DE VIDA`;
        simRef.current.waveAnnouncementTimerSec = 2.8;
        return;
      }

      // Expanded Arena Spawn Points (Inner, Mid, and Outer Sectors)
      const direction = simRef.current.team === 'policia' ? 1 : -1;
      const spawnLocations = [
        new THREE.Vector3(-2, 0, 16 * direction),
        new THREE.Vector3(2, 0, 8 * direction),
        new THREE.Vector3(-2, 0, -8 * direction),
        new THREE.Vector3(25, 0, 0),
        new THREE.Vector3(-25, 0, 0),
        new THREE.Vector3(2, 0, -28 * direction),
        new THREE.Vector3(-27, 0, 26 * direction),
        new THREE.Vector3(27, 0, -26 * direction),
      ];

      const totalCount =
        mode === 'blitz' ? 8 : mode === 'online_pvp' ? 7 : Math.min(11, 4 + waveNum * 2);

      for (let i = 0; i < totalCount; i++) {
        const spawnPt = spawnLocations[i % spawnLocations.length].clone();
        spawnPt.x += (Math.random() - 0.5) * 1.6;
        spawnPt.z += (Math.random() - 0.5) * 1.6;
        resolvePositionCollision(spawnPt, 0.9);
        spawnPt.y = groundAt(spawnPt.x, spawnPt.z);

        let eClass: EnemyClassId = 'assault';
        if (i % 4 === 1) eClass = 'flanker';
        else if (i % 4 === 2 && waveNum >= 1) eClass = 'marksman';
        else if (i % 4 === 3 && waveNum >= 2) eClass = 'juggernaut';

        // Pick a random weapon for the enemy to hold in its hands!
        const randomWeapon: WeaponId =
          WEAPON_ORDER[Math.floor(Math.random() * WEAPON_ORDER.length)];
        const wepSpec = WEAPONS_CATALOG[randomWeapon];

        const classSpecs: Record<
          EnemyClassId,
          { name: string; hp: number; speed: number }
        > = {
          assault: {
            name: `ASSALTO [${wepSpec.code}]`,
            hp: 85 + waveNum * 8,
            speed: 5.8,
          },
          flanker: {
            name: `CORREDOR [${wepSpec.code}]`,
            hp: 70 + waveNum * 6,
            speed: 7.4,
          },
          marksman: {
            name: `ATIRADOR [${wepSpec.code}]`,
            hp: 75 + waveNum * 7,
            speed: 4.8,
          },
          juggernaut: {
            name: `JUGGERNAUT [${wepSpec.code}]`,
            hp: 175 + waveNum * 20,
            speed: 4.2,
          },
          target: {
            name: 'ALVO TÁTICO',
            hp: 100,
            speed: 3.5,
          },
          operator_pvp: {
            name: 'OPERADOR ONLINE',
            hp: 100,
            speed: 7.2,
          },
        };

        // Scale enemy firing rate & damage according to the random weapon in its hand!
        const wepFireConfig: Record<WeaponId, { dmg: number; interval: number }> = {
          pistol: { dmg: 16, interval: 1.15 },
          rifle: { dmg: 18, interval: 0.95 },
          shotgun: { dmg: 11, interval: 1.65 }, // Fires 3 pellets per burst!
          sniper: { dmg: 32, interval: 2.35 },
          parafal: { dmg: 21, interval: 1.1 },
          fal: { dmg: 21, interval: 1.1 },
        };

        const spec = classSpecs[eClass];
        const fireCfg = wepFireConfig[randomWeapon];
        const id = `enemy-${waveNum}-${i}-${Date.now()}-${Math.random()}`;
        const rig = createEnemyUnitMesh(id, eClass, TEAMS[enemyTeam].name.toUpperCase(), TEAMS[enemyTeam].colorHex, randomWeapon, enemyTeam);
        rig.root.position.copy(spawnPt);
        scene.add(rig.root);

        enemies.push({
          id,
          enemyClass: eClass,
          team: enemyTeam,
          equippedWeapon: randomWeapon,
          name: `${TEAMS[enemyTeam].name.toUpperCase()} [${wepSpec.code}]`,
          hp: spec.hp,
          maxHp: spec.hp,
          speed: spec.speed * wepSpec.mobility,
          damage: fireCfg.dmg,
          fireIntervalSec: fireCfg.interval,
          fireCooldownSec: 0.9 + Math.random() * 1.2,
          aimChargeSec: 0,
          strafeDir: Math.random() > 0.5 ? 1 : -1,
          strafeTimerSec: 1.4 + Math.random() * 1.4,
          velocity: new THREE.Vector3(),
          knockbackVel: new THREE.Vector3(),
          runCyclePhase: Math.random() * Math.PI * 2,
          hitFlinch: 0,
          rig,
          patrolOrigin: spawnPt.clone(),
        });
      }
    };

    // Weapon Switch Handler
    const switchWeapon = (newWeapon: WeaponId) => {
      const sim = simRef.current;
      if (sim.activeWeapon === newWeapon && !sim.isReloading) return;
      sim.activeWeapon = newWeapon;
      sim.isReloading = false;
      sim.isAds = false;
      sim.equipTransition = 1.0;

      WEAPON_ORDER.forEach((wId) => {
        weaponRigs[wId].root.visible = wId === newWeapon;
      });
      soundEngine.playWeaponSwitch();
      syncPlayerHud();
    };

    // Reload Handler
    const triggerReload = () => {
      const sim = simRef.current;
      if (sim.isReloading || sim.isGameOver) return;
      const spec = WEAPONS_CATALOG[sim.activeWeapon];
      const rt = sim.weaponsState[sim.activeWeapon];
      if (rt.mag >= spec.magSize || rt.reserve <= 0) return;

      sim.isReloading = true;
      sim.isAds = false;
      sim.reloadStartTime = performance.now();
      soundEngine.playReloadStart();
      syncPlayerHud();
    };

    // Resupply All Handler
    const resupplyAll = () => {
      const sim = simRef.current;
      sim.hp = sim.maxHp;
      sim.armor = sim.maxArmor;
      WEAPON_ORDER.forEach((wId) => {
        sim.weaponsState[wId] = {
          mag: WEAPONS_CATALOG[wId].magSize,
          reserve: WEAPONS_CATALOG[wId].maxReserve,
        };
      });
      sim.isReloading = false;
      sim.supplyMessage = 'ARSENAL, VIDA E COLETE 100% REABASTECIDOS';
      sim.supplyMessageTimerSec = 2.5;
      soundEngine.playSupplyPickup();
    };

    // Restart Mission Handler
    const restartMission = (newMode?: GameModeId) => {
      const sim = simRef.current;
      timers.forEach(timer => window.clearTimeout(timer));
      timers.clear();
      sim.isRespawning = false;
      sim.isTriggerHeld = false;
      sim.keys = {};
      sim.deathInfo = null;
      const targetMode = newMode || sim.gameMode;
      sim.gameMode = targetMode;
      sim.hp = 100;
      sim.armor = 100;
      sim.stamina = 100;
      sim.wave = 1;
      sim.score = 0;
      sim.kills = 0;
      sim.deaths = 0;
      sim.headshots = 0;
      sim.shotsFired = 0;
      sim.shotsHit = 0;
      sim.streak = 0;
      sim.modeTimerSec = 90;
      sim.isGameOver = false;
      sim.isPaused = sim.inLobby;
      sim.performanceGraceUntil = performance.now() + 5000;
      sim.eyeHeight = 1.72;
      sim.isGrounded = true;
      sim.isCrouching = false;
      sim.isAds = false;
      sim.isReloading = false;
      const spawn = getSpawnOnMap(selectedMap, sim.team || 'policia');
      sim.playerPos.set(spawn.x, spawn.y, spawn.z);
      sim.yaw = spawn.yaw;
      sim.playerVel.set(0, 0, 0);
      sim.pitch = 0;
      camera.position.copy(sim.playerPos);
      camera.rotation.set(0, sim.yaw, 0);

      WEAPON_ORDER.forEach((wId) => {
        sim.weaponsState[wId] = {
          mag: WEAPONS_CATALOG[wId].magSize,
          reserve: WEAPONS_CATALOG[wId].maxReserve,
        };
      });

      setIsGameOver(false);
      setKillFeed([]);
      setFloatingDamages([]);
      sim.waveAnnouncement = `${MAPS[selectedMap].name.toUpperCase()} // TIME ${TEAMS[sim.team || 'policia'].name.toUpperCase()}`;
      sim.waveAnnouncementTimerSec = 2.5;
      spawnWave(1, targetMode);
      sim.damageFlashAlpha = 0;
      syncPlayerHud();
    };

    // Core Weapon Fire Execution (Enhanced Ballistics + Shell Ejection + Shockwaves + Knockback Physics)
    const executeWeaponShot = () => {
      const sim = simRef.current;
      if (sim.isReloading || sim.isPaused || sim.isGameOver || !sim.deployed || sim.hp <= 0) return;

      const now = performance.now();
      const spec = WEAPONS_CATALOG[sim.activeWeapon];
      const rt = sim.weaponsState[sim.activeWeapon];

      if (now - sim.lastShotTimeMs < spec.fireIntervalMs) return;

      if (rt.mag <= 0) {
        sim.lastShotTimeMs = now;
        soundEngine.playDryFire();
        triggerReload();
        return;
      }

      rt.mag -= 1;
      sim.lastShotTimeMs = now;
      sim.shotsFired += 1;
      sim.isInspecting = false;

      soundEngine.playWeaponFire(sim.activeWeapon);
      spawnShellCasing(sim.activeWeapon);

      const activeRig = weaponRigs[sim.activeWeapon];
      activeRig.muzzleFlashGroup.visible = true;
      activeRig.muzzleFlashGroup.rotation.z = Math.random() * Math.PI * 2;
      muzzleLight.color.set(spec.tracerColor);
      muzzleLight.intensity = 6.5;
      setTimeout(() => {
        activeRig.muzzleFlashGroup.visible = false;
        muzzleLight.intensity = 0;
      }, 52);

      sim.weaponKickZ = Math.min(0.14, sim.weaponKickZ + spec.recoilKick * 1.15);
      sim.weaponKickPitch = Math.min(0.22, sim.weaponKickPitch + spec.recoilKick * 1.6);
      sim.slideKickZ = 0.068;

      const muzzleWorldPos = new THREE.Vector3();
      activeRig.muzzlePoint.getWorldPosition(muzzleWorldPos);

      const allEnemyHitMeshes: THREE.Object3D[] = [];
      enemies.forEach((e) => {
        allEnemyHitMeshes.push(...e.rig.hitMeshes);
      });
      remoteOperatorRigs.forEach((rRig) => {
        if (rRig.rig.root.visible) allEnemyHitMeshes.push(...rRig.rig.hitMeshes);
      });
      scene.updateMatrixWorld(true);
      const combinedTargets = [...allEnemyHitMeshes, ...raycastTargets];

      const baseSpread = sim.isAds ? spec.adsSpread : spec.hipSpread;
      const movePenalty = sim.playerVel.length() > 1.0 ? 0.008 : 0;
      const totalSpread = baseSpread + sim.dynamicSpread * 0.35 + movePenalty;

      let registeredAnyHit = false;
      let registeredHeadshot = false;
      let registeredKill = false;

      const damageAccumulator = new Map<
        EnemyInstance,
        {
          totalDmg: number;
          isHeadshot: boolean;
          hitPoint: THREE.Vector3;
          rayDir: THREE.Vector3;
        }
      >();

      const pvpDamageAccumulator = new Map<
        RemoteOperatorRigInstance,
        { totalDmg: number; isHeadshot: boolean; hitPoint: THREE.Vector3 }
      >();

      const beamThickness =
        sim.activeWeapon === 'sniper'
          ? 0.035
          : sim.activeWeapon === 'shotgun'
          ? 0.012
          : 0.018;

      for (let p = 0; p < spec.pellets; p++) {
        const spreadX = (Math.random() - 0.5) * 2 * totalSpread;
        const spreadY = (Math.random() - 0.5) * 2 * totalSpread;

        const rayDir = new THREE.Vector3(spreadX, spreadY, -1).normalize();
        rayDir.applyQuaternion(camera.quaternion);

        raycaster.set(camera.position, rayDir);
        raycaster.far = 190;

        const intersects = raycaster.intersectObjects(combinedTargets, false);

        if (intersects.length > 0) {
          const hit = intersects[0];
          const hitPoint = hit.point.clone();
          spawnTracer(muzzleWorldPos, hitPoint, spec.tracerColor, beamThickness);

          if (p === 0 && sim.netManager) {
            sim.netManager.sendPacket({
              type: 'shot_fired',
              shooterId: sim.netManager.localPlayerId,
              shooterCallsign: sim.netManager.localCallsign,
              weapon: sim.activeWeapon,
              origin: [muzzleWorldPos.x, muzzleWorldPos.y, muzzleWorldPos.z],
              target: [hitPoint.x, hitPoint.y, hitPoint.z],
              color: spec.tracerColor,
            });
          }

          const enemyId = hit.object.userData?.enemyId as string | undefined;
          const hitZone = hit.object.userData?.hitZone as 'head' | 'body' | undefined;
          const isRemotePlayer = hit.object.userData?.isRemotePlayer as boolean | undefined;

          if (enemyId && isRemotePlayer) {
            const remoteTarget = remoteOperatorRigs.get(enemyId);
            if (remoteTarget && canDamageTeam(sim.team, remoteTarget.team)) {
              registeredAnyHit = true;
              const isHead = hitZone === 'head';
              if (isHead) registeredHeadshot = true;

              const dist = camera.position.distanceTo(hitPoint);
              let distFactor = 1.0;
              if (sim.activeWeapon === 'shotgun' && dist > 18) {
                distFactor = Math.max(0.38, 1 - (dist - 18) / 38);
              }
              const pelletDmg = Math.round(
                spec.damage * (isHead ? spec.headshotMultiplier : 1.0) * distFactor
              );

              const prev = pvpDamageAccumulator.get(remoteTarget);
              pvpDamageAccumulator.set(remoteTarget, {
                totalDmg: (prev ? prev.totalDmg : 0) + pelletDmg,
                isHeadshot: (prev ? prev.isHeadshot : false) || isHead,
                hitPoint,
              });
              spawnSparks(hitPoint, isHead ? 0xff5500 : 0x00f0ff, isHead ? 9 : 5, 1.15);
              spawnImpactShockwave(
                hitPoint,
                rayDir.clone().negate(),
                isHead ? 0xff5500 : 0x00f0ff
              );
            }
          } else if (enemyId) {
            const targetEnemy = enemies.find((e) => e.id === enemyId);
            if (targetEnemy && targetEnemy.hp > 0) {
              registeredAnyHit = true;
              const isHead = hitZone === 'head';
              if (isHead) registeredHeadshot = true;

              const dist = camera.position.distanceTo(hitPoint);
              let distFactor = 1.0;
              if (sim.activeWeapon === 'shotgun' && dist > 18) {
                distFactor = Math.max(0.38, 1 - (dist - 18) / 38);
              }

              const pelletDmg = Math.round(
                spec.damage * (isHead ? spec.headshotMultiplier : 1.0) * distFactor
              );

              const prev = damageAccumulator.get(targetEnemy);
              damageAccumulator.set(targetEnemy, {
                totalDmg: (prev ? prev.totalDmg : 0) + pelletDmg,
                isHeadshot: (prev ? prev.isHeadshot : false) || isHead,
                hitPoint,
                rayDir: rayDir.clone(),
              });

              spawnSparks(hitPoint, isHead ? 0xff5500 : 0x00f0ff, isHead ? 9 : 5, 1.15);
              if (p === 0) {
                spawnImpactShockwave(
                  hitPoint,
                  rayDir.clone().negate(),
                  isHead ? 0xff5500 : 0x00f0ff
                );
              }
            }
          } else {
            spawnSparks(hitPoint, 0xffaa00, 4, 0.8);
            if (hit.face?.normal) {
              const worldNormal = hit.face.normal
                .clone()
                .transformDirection(hit.object.matrixWorld);
              spawnBulletDecal(hitPoint, worldNormal, 0x05070a);
              if (p === 0) {
                spawnImpactShockwave(hitPoint, worldNormal, 0xffaa00);
              }
            }
          }
        } else {
          const farPoint = camera.position.clone().addScaledVector(rayDir, 120);
          spawnTracer(muzzleWorldPos, farPoint, spec.tracerColor, beamThickness);
          if (p === 0 && sim.netManager) {
            sim.netManager.sendPacket({
              type: 'shot_fired',
              shooterId: sim.netManager.localPlayerId,
              shooterCallsign: sim.netManager.localCallsign,
              weapon: sim.activeWeapon,
              origin: [muzzleWorldPos.x, muzzleWorldPos.y, muzzleWorldPos.z],
              target: [farPoint.x, farPoint.y, farPoint.z],
              color: spec.tracerColor,
            });
          }
        }
      }

      if (registeredAnyHit) {
        sim.shotsHit += 1;
      }

      // Process Online PvP Damage against Remote Players
      pvpDamageAccumulator.forEach((info, remoteOp) => {
        if (sim.netManager && sim.team) {
          sim.netManager.sendPacket({
            type: 'damage_event',
            attackerTeam: sim.team,
            attackerId: sim.netManager.localPlayerId,
            attackerCallsign: sim.netManager.localCallsign,
            victimId: remoteOp.id,
            weapon: sim.activeWeapon,
            damage: info.totalDmg,
            isHeadshot: info.isHeadshot,
          });
        }

        const projected = info.hitPoint.clone().project(camera);
        const screenX = Math.max(12, Math.min(88, (projected.x * 0.5 + 0.5) * 100));
        const screenY = Math.max(12, Math.min(88, (-projected.y * 0.5 + 0.5) * 100));

        const dmgEntry: FloatingDamage = {
          id: `dmg-pvp-${Date.now()}-${Math.random()}`,
          x: screenX,
          y: screenY,
          amount: info.totalDmg,
          isHeadshot: info.isHeadshot,
          isKill: false,
        };
        setFloatingDamages((prev) => [...prev.slice(-10), dmgEntry]);
        setTimeout(() => {
          setFloatingDamages((prev) => prev.filter((d) => d.id !== dmgEntry.id));
        }, 720);
      });

      // Apply accumulated damage & physical knockback impulse per AI enemy
      damageAccumulator.forEach((info, enemy) => {
        if (enemy.hp <= 0) return;
        enemy.hp -= info.totalDmg;

        // Apply physical bullet knockback impulse & hit flinch
        const knockForce =
          sim.activeWeapon === 'shotgun' || sim.activeWeapon === 'sniper' ? 7.5 : 3.6;
        enemy.knockbackVel.x += info.rayDir.x * knockForce;
        enemy.knockbackVel.z += info.rayDir.z * knockForce;
        enemy.hitFlinch = 1.0;

        // Update 3D Health Bar above Enemy's Head
        updateEnemyHealthBarVisual(enemy.rig, enemy.hp, enemy.maxHp);

        const projected = info.hitPoint.clone().project(camera);
        const screenX = Math.max(12, Math.min(88, (projected.x * 0.5 + 0.5) * 100));
        const screenY = Math.max(12, Math.min(88, (-projected.y * 0.5 + 0.5) * 100));

        const killed = enemy.hp <= 0;
        if (killed) {
          registeredKill = true;
        }

        const dmgEntry: FloatingDamage = {
          id: `dmg-${Date.now()}-${Math.random()}`,
          x: screenX + (Math.random() - 0.5) * 3,
          y: screenY,
          amount: info.totalDmg,
          isHeadshot: info.isHeadshot,
          isKill: killed,
        };
        setFloatingDamages((prev) => [...prev.slice(-10), dmgEntry]);
        setTimeout(() => {
          setFloatingDamages((prev) => prev.filter((d) => d.id !== dmgEntry.id));
        }, 720);

        if (killed) {
          const distMeters = Math.round(camera.position.distanceTo(enemy.rig.root.position));
          const nowSec = performance.now() / 1000;
          if (nowSec - sim.lastKillTime < 5.5) {
            sim.streak += 1;
          } else {
            sim.streak = 1;
          }
          sim.lastKillTime = nowSec;

          const basePts = info.isHeadshot ? 200 : 100;
          const streakBonus = (sim.streak - 1) * 25;
          const totalPts = basePts + streakBonus;

          sim.score += totalPts;
          sim.kills += 1;
          if (info.isHeadshot) sim.headshots += 1;
          if (sim.gameMode === 'blitz' && info.isHeadshot) {
            sim.modeTimerSec = Math.min(120, sim.modeTimerSec + 3);
          }

          const explosionPos = enemy.rig.root.position.clone().add(new THREE.Vector3(0, 1.3, 0));
          spawnSparks(explosionPos, 0xd3b58c, 6, 0.7);

          corpses.spawn({ id: `npc-${enemy.id}`, position: enemy.rig.root.position.clone(), yaw: enemy.rig.root.rotation.y, weapon: enemy.equippedWeapon, team: enemy.team, rig: enemy.rig });
          const idx = enemies.indexOf(enemy);
          if (idx !== -1) enemies.splice(idx, 1);

          const kfEntry: KillFeedEntry = {
            id: `kf-${Date.now()}-${Math.random()}`,
            weaponCode: spec.code,
            enemyName: enemy.name,
            isHeadshot: info.isHeadshot,
            points: totalPts,
            distanceMeters: distMeters,
            timestamp: Date.now(),
          };
          setKillFeed((prev) => [kfEntry, ...prev.slice(0, 5)]);

          if (sim.gameMode === 'range' || sim.gameMode === 'blitz') {
            setTimeout(() => {
              if (sim.isGameOver) return;
              if (enemies.length < (sim.gameMode === 'range' ? 7 : 8)) {
                spawnWave(sim.wave, sim.gameMode);
              }
            }, 1400);
          } else if (enemies.length === 0) {
            sim.wave += 1;
            sim.armor = Math.min(sim.maxArmor, sim.armor + 45);
            sim.hp = Math.min(sim.maxHp, sim.hp + 25);
            WEAPON_ORDER.forEach((wId) => {
              sim.weaponsState[wId].reserve = Math.min(
                WEAPONS_CATALOG[wId].maxReserve,
                sim.weaponsState[wId].reserve + WEAPONS_CATALOG[wId].magSize * 2
              );
            });
            simRef.current.waveAnnouncement = `ONDA CONCLUÍDA! REFORÇOS HOSTIS EM 2 SEGUNDOS...`;
            simRef.current.waveAnnouncementTimerSec = 2.2;
            soundEngine.playSupplyPickup();
            setTimeout(() => {
              if (!sim.isGameOver) {
                spawnWave(sim.wave, sim.gameMode);
              }
            }, 1800);
          }
        }
      });

      if (registeredAnyHit) {
        sim.hitmarkerState = registeredHeadshot
          ? 'headshot'
          : registeredKill
          ? 'kill'
          : 'hit';
        sim.hitmarkerTimerSec = registeredHeadshot || registeredKill ? 0.26 : 0.14;
        soundEngine.playHitmarker(registeredHeadshot, registeredKill);
      }

      const adsRecoilMult = sim.isAds ? 0.62 : 1.0;
      sim.pitch = Math.min(Math.PI / 2.2, sim.pitch + spec.recoilKick * adsRecoilMult);
      sim.yaw += (Math.random() - 0.5) * spec.recoilKick * 0.45 * adsRecoilMult;
      sim.dynamicSpread = Math.min(0.08, sim.dynamicSpread + spec.recoilKick * 0.6);

      if (rt.mag === 0 && rt.reserve > 0) {
        setTimeout(() => {
          if (simRef.current.weaponsState[simRef.current.activeWeapon].mag === 0) {
            triggerReload();
          }
        }, 260);
      }
    };

    simRef.current.switchWeaponFn = switchWeapon;
    simRef.current.triggerReloadFn = triggerReload;
    simRef.current.fireSingleShotFn = executeWeaponShot;
    simRef.current.restartMissionFn = restartMission;
    simRef.current.resupplyAllFn = resupplyAll;

    spawnWave(1, simRef.current.gameMode);

    // Input Event Listeners
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const code = e.code;
      if (simRef.current.isGameOver) return;
      if (e.repeat && ['KeyV', 'KeyC', 'KeyF', 'Tab', 'Escape'].includes(code)) return;
      simRef.current.keys[code] = true;

      if (code === 'Tab' || code === 'Escape') {
        if (simRef.current.inLobby) return;
        simRef.current.isTriggerHeld = false;
        simRef.current.keys = {};
        e.preventDefault();
        if (document.pointerLockElement) {
          document.exitPointerLock();
        }
        setIsArmoryOpen((prev) => !prev);
        return;
      }

      if (simRef.current.isPaused || simRef.current.isGameOver) return;

      if (code === 'Digit1') switchWeapon('pistol');
      else if (code === 'Digit2') switchWeapon('rifle');
      else if (code === 'Digit3') switchWeapon('shotgun');
      else if (code === 'Digit4') switchWeapon('sniper');
      else if (code === 'Digit5') switchWeapon('parafal');
      else if (code === 'Digit6') switchWeapon('fal');
      else if (code === 'KeyR') triggerReload();
      else if (code === 'KeyV') {
        simRef.current.isAds = !simRef.current.isAds;
        syncPlayerHud();
      } else if (code === 'KeyC') {
        simRef.current.isCrouching = !simRef.current.isCrouching;
        syncPlayerHud();
      } else if (code === 'KeyF') {
        simRef.current.isInspecting = true;
        simRef.current.inspectTimerSec = 2.2;
      } else if (code === 'Space') {
        if (simRef.current.isGrounded) {
          simRef.current.playerVel.y = 6.8;
          simRef.current.isGrounded = false;
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      simRef.current.keys[e.code] = false;
    };

    const onMouseDown = (e: MouseEvent) => {
      if (simRef.current.isPaused || simRef.current.isGameOver) return;
      const targetEl = e.target as HTMLElement;
      if (targetEl && targetEl.closest('button, input, label')) return;

      if (e.button === 0) {
        if (!document.pointerLockElement && renderer.domElement.requestPointerLock) {
          try {
            const lock = renderer.domElement.requestPointerLock();
            if (lock) lock.catch(() => {});
          } catch {
            // fallback drag look
          }
        }
        simRef.current.isTriggerHeld = true;
        simRef.current.semiShotConsumed = false;
        simRef.current.isDraggingLook = true;
        simRef.current.lastMouseX = e.clientX;
        simRef.current.lastMouseY = e.clientY;
        executeWeaponShot();
        simRef.current.semiShotConsumed = true;
      } else if (e.button === 2) {
        simRef.current.isAds = true;
        syncPlayerHud();
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        simRef.current.isTriggerHeld = false;
        simRef.current.semiShotConsumed = false;
        simRef.current.isDraggingLook = false;
      } else if (e.button === 2) {
        simRef.current.isAds = false;
        syncPlayerHud();
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      const sim = simRef.current;
      if (sim.isPaused || sim.isGameOver) return;

      const adsSensFactor = sim.isAds
        ? sim.activeWeapon === 'sniper'
          ? 0.32
          : sim.activeWeapon === 'parafal' ? 0.44 : 0.65
        : 1.0;
      const baseFactor = 0.0021 * sim.sensitivity * adsSensFactor;

      if (document.pointerLockElement === renderer.domElement) {
        sim.yaw -= e.movementX * baseFactor;
        sim.pitch = Math.max(
          -Math.PI / 2.25,
          Math.min(Math.PI / 2.25, sim.pitch - e.movementY * baseFactor)
        );
      } else if (sim.isDraggingLook) {
        const dx = e.clientX - sim.lastMouseX;
        const dy = e.clientY - sim.lastMouseY;
        sim.lastMouseX = e.clientX;
        sim.lastMouseY = e.clientY;
        sim.yaw -= dx * baseFactor * 1.4;
        sim.pitch = Math.max(
          -Math.PI / 2.25,
          Math.min(Math.PI / 2.25, sim.pitch - dy * baseFactor * 1.4)
        );
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (simRef.current.isPaused || simRef.current.isGameOver) return;
      const curIdx = WEAPON_ORDER.indexOf(simRef.current.activeWeapon);
      const nextIdx =
        e.deltaY > 0
          ? (curIdx + 1) % WEAPON_ORDER.length
          : (curIdx - 1 + WEAPON_ORDER.length) % WEAPON_ORDER.length;
      switchWeapon(WEAPON_ORDER[nextIdx]);
    };

    const onContextMenu = (e: MouseEvent) => {
      if (!simRef.current.inLobby && !simRef.current.isPaused) e.preventDefault();
    };

    const onPointerLockChange = () => {
      const locked = document.pointerLockElement === renderer.domElement;
      setIsPointerLocked(locked);
    };

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      applyGraphicsConfig(simRef.current.graphicsSettings);
    };

    const clearInput = () => {
      simRef.current.keys = {};
      simRef.current.isTriggerHeld = false;
      simRef.current.isDraggingLook = false;
    };
    window.addEventListener('blur', clearInput);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('wheel', onWheel);
    window.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    window.addEventListener('resize', onResize);

    const publishState = () => {
      const sim = simRef.current;
      netManager.sendPacket({
            type: 'player_state',
            sentAt: Date.now(),
            player: {
              id: netManager.localPlayerId,
              callsign: netManager.localCallsign,
              team: sim.team,
              deployed: sim.deployed && !sim.inLobby && sim.gameMode === 'online_pvp',
              mapId: selectedMap,
              x: Number(sim.playerPos.x.toFixed(2)),
              y: Number(sim.playerPos.y.toFixed(2)),
              z: Number(sim.playerPos.z.toFixed(2)),
              yaw: Number(sim.yaw.toFixed(3)),
              pitch: Number(sim.pitch.toFixed(3)),
              weapon: sim.activeWeapon,
              hp: Math.round(sim.hp),
              maxHp: sim.maxHp,
              armor: Math.round(sim.armor),
              isCrouching: sim.isCrouching,
              isAds: sim.isAds,
              kills: sim.kills,
              deaths: sim.deaths,
              death: sim.deathInfo ? { ...sim.deathInfo, ageMs: Math.max(0, performance.now() - sim.deathBornAt) } : undefined,
              score: sim.score,
              colorHex: netManager.localColorHex,
              lastUpdated: Date.now(),
              pingMs: 0,
            },
          });
    };
    const networkHeartbeat = window.setInterval(publishState, 100);
    simRef.current.leaveMissionFn = () => {
      const sim = simRef.current;
      sim.deployed = false;
      sim.inLobby = true;
      sim.isPaused = true;
      sim.isGameOver = false;
      sim.isRespawning = false;
      sim.isReloading = false;
      sim.isAds = false;
      clearInput();
      timers.forEach(timer => window.clearTimeout(timer));
      timers.clear();
      clearAllEnemies();
      corpses.clear();
      remoteDeathTimes.clear();
      soundEngine.stopCombat();
      publishState();
    };
    // Warm the map shaders behind the lobby instead of stalling the first movement frame.
    renderer.compileAsync(scene, camera).then(() => {
      if (!disposed) setEngineReady(true);
    }).catch(() => { if (!disposed) setEngineReady(true); });

    // Main 60FPS Simulation & Render Loop
    let animationFrameId: number;
    let lastTime = performance.now();
    // Controle de PlayStation / Xbox (ver src/gamepad.ts)
    const gamepadReader = createGamepadReader();
    const padAntes = { connected: false, fire: false, ads: false };
    // nos menus (lobby, arsenal, morte, fim de jogo) o controle navega pelos botões
    const pararMenuControle = iniciarMenuControle(() => {
      const s = simRef.current;
      return s.isPaused || s.isGameOver || !s.deployed || s.hp <= 0;
    });
    let hudSyncAccumulator = 0;
    let fpsFrameCounter = 0;
    let fpsTimerSec = 0;
    let lowFpsStrikeCount = 0;
    let renderedFrames = 0;

    if (import.meta.env.DEV) window.__vanguardDiagnostics = () => ({
      team: simRef.current.team, deployed: simRef.current.deployed, paused: simRef.current.isPaused,
      mapId: selectedMap, gameOver: simRef.current.isGameOver, groundHeight: groundAt(simRef.current.playerPos.x, simRef.current.playerPos.z),
      audio: soundEngine.getStatus(),
      corpses: corpses.getStatus(),
      sky: livingSky.getStatus(),
      hasChristLandmark: !!scene.getObjectByName('cristo-redentor'),
      cameraFov: camera.fov,
      look: { yaw: simRef.current.yaw, pitch: simRef.current.pitch },
      targets: enemies.map(enemy => ({ id: enemy.id, x: enemy.rig.root.position.x, y: enemy.rig.root.position.y, z: enemy.rig.root.position.z, hp: enemy.hp })),
      graphicsPreset: simRef.current.graphicsSettings.preset,
      antialiasingEnabled: postProcessor.smaaPass.enabled,
      position: { x: simRef.current.playerPos.x, y: simRef.current.playerPos.y, z: simRef.current.playerPos.z },
      weapon: simRef.current.activeWeapon, hp: simRef.current.hp, armor: simRef.current.armor,
      isAds: simRef.current.isAds,
      mag: simRef.current.weaponsState[simRef.current.activeWeapon].mag, kills: simRef.current.kills,
      enemyCount: enemies.length, enemyWeapons: enemies.map(enemy => enemy.equippedWeapon),
      remoteTeams: [...netManager.remotePlayers.values()].map(player => player.team),
      localPlayerId: netManager.localPlayerId, frames: renderedFrames,
    });

    const animate = (now: number) => {
      animationFrameId = requestAnimationFrame(animate);

      const elapsed = (now - lastTime) / 1000;
      const dt = Math.min(0.05, elapsed);
      lastTime = now;

      const sim = simRef.current;
      const activeSpec = WEAPONS_CATALOG[sim.activeWeapon];
      // lê o controle uma vez por quadro (mesmo pausado, para o botão Options funcionar)
      const pad = gamepadReader.read();
      if (pad.connected !== padAntes.connected) {
        sim.supplyMessage = pad.connected ? 'CONTROLE CONECTADO' : 'CONTROLE DESCONECTADO';
        sim.supplyMessageTimerSec = 2.5;
        padAntes.connected = pad.connected;
      }
      if (pad.menuPressed && !sim.inLobby && !sim.isGameOver) {   // Options / Menu = abre o arsenal (igual ao Tab)
        sim.isTriggerHeld = false;
        sim.keys = {};
        if (document.pointerLockElement) document.exitPointerLock();
        setIsArmoryOpen((prev) => !prev);
      }
      corpses.update(now);
      livingSky.update(now / 1000);

      // Measure real-time FPS & check Auto-Adapt Hardware Protection
      fpsFrameCounter += 1;
      fpsTimerSec += elapsed;
      if (fpsTimerSec >= 1.0) {
        const measuredFps = Math.round(fpsFrameCounter / fpsTimerSec);
        sim.fps = measuredFps;
        fpsFrameCounter = 0;
        fpsTimerSec = 0;

        // Loading shaders and drawing menus are not representative gameplay samples.
        if (measuredFps < 28 && sim.graphicsSettings.preset !== 'low' && !sim.inLobby && !sim.isPaused && !document.hidden && now > sim.performanceGraceUntil) {
          lowFpsStrikeCount += 1;
          sim.lowFpsWarning = true;
          if (sim.graphicsSettings.autoAdaptFps && lowFpsStrikeCount >= 2) {
            const downgradePreset: GraphicsPresetId =
              sim.graphicsSettings.preset === '4k'
                ? 'high'
                : sim.graphicsSettings.preset === 'ultra'
                ? 'medium'
                : 'low';
            const downgraded = { ...GRAPHICS_PRESETS[downgradePreset], brightness: sim.graphicsSettings.brightness, lightingMode: sim.graphicsSettings.lightingMode, autoAdaptFps: true };
            applyGraphicsConfig(downgraded);
            setGraphicsSettings(downgraded);
            sim.supplyMessage = `GRÁFICOS OTIMIZADOS AUTOMATICAMENTE (${downgradePreset.toUpperCase()}) PARA REDUZIR A CARGA`;
            sim.supplyMessageTimerSec = 3.2;
            lowFpsStrikeCount = 0;
          }
        } else {
          lowFpsStrikeCount = 0;
          if (measuredFps >= 36) sim.lowFpsWarning = false;
        }
      }

      if (!sim.isPaused && !sim.isGameOver && sim.hp > 0 && sim.deployed) {
        // 0. Controle: mira, gatilho e botões
        if (pad.connected) {
          const adsPad = sim.isAds
            ? sim.activeWeapon === 'sniper' ? 0.32 : sim.activeWeapon === 'parafal' ? 0.44 : 0.65
            : 1.0;
          const giro = 2.8 * sim.sensitivity * adsPad * dt;     // velocidade da mira no analógico direito
          sim.yaw -= pad.lookX * giro;
          sim.pitch = Math.max(-Math.PI / 2.25, Math.min(Math.PI / 2.25, sim.pitch - pad.lookY * giro));
          if (pad.fireHeld && !padAntes.fire) {                 // R2 / RT apertado
            sim.isTriggerHeld = true;
            sim.semiShotConsumed = false;
            executeWeaponShot();
            sim.semiShotConsumed = true;
            rumble(50, 0.35);
          } else if (!pad.fireHeld && padAntes.fire) {          // R2 / RT solto
            sim.isTriggerHeld = false;
            sim.semiShotConsumed = false;
          }
          if (pad.fireHeld && sim.isTriggerHeld && activeSpec.fireMode === 'AUTO') rumble(30, 0.2);
          if (pad.adsHeld !== padAntes.ads) { sim.isAds = pad.adsHeld; syncPlayerHud(); }   // L2 / LT mira
          if (pad.jumpPressed && sim.isGrounded) { sim.playerVel.y = 6.8; sim.isGrounded = false; }   // X / A pula
          if (pad.crouchPressed) { sim.isCrouching = !sim.isCrouching; syncPlayerHud(); }          // Bolinha / B agacha
          if (pad.reloadPressed) triggerReload();                                                  // Quadrado / X recarrega
          if (pad.inspectPressed) { sim.isInspecting = true; sim.inspectTimerSec = 2.2; }         // Triângulo / Y inspeciona
          if (pad.prevWeaponPressed || pad.nextWeaponPressed) {                                    // L1 / R1 trocam a arma
            const idx = WEAPON_ORDER.indexOf(sim.activeWeapon);
            const passo = pad.nextWeaponPressed ? 1 : -1;
            switchWeapon(WEAPON_ORDER[(idx + passo + WEAPON_ORDER.length) % WEAPON_ORDER.length]);
          }
        } else if (padAntes.fire) {
          sim.isTriggerHeld = false;
        }
        padAntes.fire = pad.connected && pad.fireHeld;
        padAntes.ads = pad.connected && pad.adsHeld;

        // 1. Automatic Firing if trigger held on AUTO weapon
        if (sim.isTriggerHeld && activeSpec.fireMode === 'AUTO') {
          executeWeaponShot();
        }

        // 2. Reload Progress Update
        let reloadProgress = 0;
        if (sim.isReloading) {
          const elapsed = now - sim.reloadStartTime;
          reloadProgress = Math.min(1, elapsed / activeSpec.reloadTimeMs);
          if (reloadProgress >= 1) {
            const rt = sim.weaponsState[sim.activeWeapon];
            const needed = activeSpec.magSize - rt.mag;
            const transfer = Math.min(needed, rt.reserve);
            rt.mag += transfer;
            rt.reserve -= transfer;
            sim.isReloading = false;
            reloadProgress = 0;
            soundEngine.playReloadComplete();
          }
        }

        // 3. Player Movement & Stamina Physics
        // teclado + analógico esquerdo do controle
        const forwardInput = Math.max(-1, Math.min(1,
          (sim.keys['KeyW'] || sim.keys['ArrowUp'] ? 1 : 0) -
          (sim.keys['KeyS'] || sim.keys['ArrowDown'] ? 1 : 0) +
          (pad.connected ? pad.moveY : 0)));
        const rightInput = Math.max(-1, Math.min(1,
          (sim.keys['KeyD'] || sim.keys['ArrowRight'] ? 1 : 0) -
          (sim.keys['KeyA'] || sim.keys['ArrowLeft'] ? 1 : 0) +
          (pad.connected ? pad.moveX : 0)));

        if (sim.keys['KeyQ']) sim.yaw += 1.8 * dt;
        if (sim.keys['KeyE']) sim.yaw -= 1.8 * dt;

        const isMoving = forwardInput !== 0 || rightInput !== 0;
        const wantsSprint =
          (sim.keys['ShiftLeft'] || sim.keys['ShiftRight'] || (pad.connected && pad.sprintHeld)) &&
          forwardInput > 0 &&
          !sim.isAds &&
          !sim.isCrouching &&
          sim.stamina > 5;

        sim.isSprinting = wantsSprint;
        if (wantsSprint && isMoving) {
          sim.stamina = Math.max(0, sim.stamina - 20 * dt);
        } else {
          sim.stamina = Math.min(100, sim.stamina + 20 * dt);
        }

        let moveSpeed = 7.8 * activeSpec.mobility;
        if (sim.isSprinting) moveSpeed *= 1.42;
        else if (sim.isCrouching) moveSpeed *= 0.58;
        else if (sim.isAds) moveSpeed *= 0.65;

        const forwardVec = new THREE.Vector3(-Math.sin(sim.yaw), 0, -Math.cos(sim.yaw));
        const rightVec = new THREE.Vector3(Math.cos(sim.yaw), 0, -Math.sin(sim.yaw));

        const moveDir = new THREE.Vector3()
          .addScaledVector(forwardVec, forwardInput)
          .addScaledVector(rightVec, rightInput);
        if (moveDir.lengthSq() > 1) moveDir.normalize();   // analógico meio inclinado = andar devagar

        sim.playerVel.x = THREE.MathUtils.lerp(sim.playerVel.x, moveDir.x * moveSpeed, 12 * dt);
        sim.playerVel.z = THREE.MathUtils.lerp(sim.playerVel.z, moveDir.z * moveSpeed, 12 * dt);

        const previousEyeHeight = sim.eyeHeight;
        sim.eyeHeight = THREE.MathUtils.lerp(sim.eyeHeight, sim.isCrouching ? 1.12 : 1.72, Math.min(1, dt * 14));
        sim.playerPos.y += sim.eyeHeight - previousEyeHeight;
        sim.playerPos.x += sim.playerVel.x * dt;
        sim.playerPos.z += sim.playerVel.z * dt;
        resolvePositionCollision(sim.playerPos, 0.55);
        const groundEyeY = groundAt(sim.playerPos.x, sim.playerPos.z) + sim.eyeHeight;
        if (sim.isGrounded && sim.playerVel.y <= 0) {
          sim.playerPos.y = groundEyeY;
          sim.playerVel.y = 0;
        } else {
          sim.playerVel.y -= 18.5 * dt;
          sim.playerPos.y += sim.playerVel.y * dt;
          if (sim.playerPos.y <= groundEyeY) {
            sim.playerPos.y = groundEyeY;
            sim.playerVel.y = 0;
            sim.isGrounded = true;
          }
        }

        // 4. Camera Orientation & FOV Zoom Interpolation
        camera.position.copy(sim.playerPos);
        camera.rotation.y = sim.yaw;
        camera.rotation.x = sim.pitch;

        const targetFov =
          sim.isAds && !sim.isReloading ? activeSpec.adsFov : sim.isSprinting ? 80 : 74;
        if (Math.abs(camera.fov - targetFov) > 0.05) {
          camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 14 * dt);
          camera.updateProjectionMatrix();
        }

        // 5. Weapon Viewmodel Animation
        const rig = weaponRigs[sim.activeWeapon];
        const targetRigPos = (
          sim.isAds && !sim.isReloading ? rig.adsPosition : rig.hipPosition
        ).clone();

        if (isMoving && sim.isGrounded) {
          const bobFreq = sim.isSprinting ? 13 : 8.5;
          const bobAmp = sim.isAds ? 0.0025 : sim.isSprinting ? 0.016 : 0.009;
          sim.bobPhase += dt * bobFreq;
          targetRigPos.x += Math.cos(sim.bobPhase) * bobAmp;
          targetRigPos.y += Math.abs(Math.sin(sim.bobPhase * 2)) * bobAmp;
        }

        sim.weaponKickZ = THREE.MathUtils.lerp(sim.weaponKickZ, 0, 16 * dt);
        sim.weaponKickPitch = THREE.MathUtils.lerp(sim.weaponKickPitch, 0, 14 * dt);
        sim.slideKickZ = THREE.MathUtils.lerp(sim.slideKickZ, 0, 24 * dt);
        sim.equipTransition = THREE.MathUtils.lerp(sim.equipTransition, 0, 10 * dt);
        sim.dynamicSpread = THREE.MathUtils.lerp(sim.dynamicSpread, 0, 8 * dt);

        targetRigPos.z += sim.weaponKickZ;
        targetRigPos.y -= sim.equipTransition * 0.22;

        rig.root.position.lerp(targetRigPos, 18 * dt);

        let targetRotX = sim.weaponKickPitch - sim.equipTransition * 0.45;
        let targetRotY = 0;
        let targetRotZ = 0;

        if (sim.isReloading) {
          const rSin = Math.sin(reloadProgress * Math.PI);
          targetRotX -= rSin * 0.48;
          targetRotZ += rSin * 0.55;
          rig.magazine.position.y = -0.09 - rSin * 0.14;
        } else {
          rig.magazine.position.y = THREE.MathUtils.lerp(rig.magazine.position.y, -0.09, 12 * dt);
        }

        if (sim.isInspecting) {
          sim.inspectTimerSec -= dt;
          if (sim.inspectTimerSec <= 0) sim.isInspecting = false;
          const iSin = Math.sin((1 - sim.inspectTimerSec / 2.2) * Math.PI);
          targetRotY = iSin * 0.68;
          targetRotZ = iSin * 0.35;
        }

        rig.root.rotation.x = THREE.MathUtils.lerp(rig.root.rotation.x, targetRotX, 16 * dt);
        rig.root.rotation.y = THREE.MathUtils.lerp(rig.root.rotation.y, targetRotY, 12 * dt);
        rig.root.rotation.z = THREE.MathUtils.lerp(rig.root.rotation.z, targetRotZ, 12 * dt);
        rig.slideOrBolt.position.z = sim.slideKickZ;

        rig.root.visible = !((sim.activeWeapon === 'sniper' || !!activeSpec.scopeZoom) && sim.isAds && !sim.isReloading);

        // 6. Interpolate Remote Online Players + Running Leg Animation + Billboard Health Bar
        remoteOperatorRigs.forEach((rRig) => {
          if (!rRig.rig.root.visible) return;
          const prevPos = rRig.rig.root.position.clone();
          rRig.rig.root.position.lerp(rRig.targetPos, 15 * dt);
          rRig.rig.root.rotation.y = rRig.targetYaw;

          const speedMoved = rRig.rig.root.position.distanceTo(prevPos) / Math.max(0.001, dt);
          if (speedMoved > 0.4) {
            rRig.runPhase += dt * 11;
            const swing = Math.sin(rRig.runPhase) * 0.65;
            rRig.rig.leftLegPivot.rotation.x = swing;
            rRig.rig.rightLegPivot.rotation.x = -swing;
            rRig.rig.leftArmPivot.rotation.x = -swing * 0.6;
          } else {
            rRig.rig.leftLegPivot.rotation.x = THREE.MathUtils.lerp(
              rRig.rig.leftLegPivot.rotation.x,
              0,
              10 * dt
            );
            rRig.rig.rightLegPivot.rotation.x = THREE.MathUtils.lerp(
              rRig.rig.rightLegPivot.rotation.x,
              0,
              10 * dt
            );
          }

          // Billboard health bar toward player camera
          rRig.rig.hpBarGroup.lookAt(camera.position);
        });

        // 8. Supply Stations (Medkits, Ballistic Vests & Ammo Crates) Rotation & Pickup
        supplyStations.forEach((st) => {
          const core = st.meshGroup.getObjectByName('floatingCore');
          if (core) {
            core.rotation.y += 1.8 * dt;
            core.position.y = 1.0 + Math.sin(now * 0.004) * 0.14;
          }
          if (st.cooldownSec > 0) {
            st.cooldownSec = Math.max(0, st.cooldownSec - dt);
            st.meshGroup.visible = false;
          } else {
            st.meshGroup.visible = true;
            const distToPlayer = Math.hypot(
              sim.playerPos.x - st.position.x,
              sim.playerPos.z - st.position.z
            );
            if (distToPlayer < 2.05 && Math.abs(sim.playerPos.y - sim.eyeHeight - st.position.y) < 2.5) {
              if (st.type === 'medkit' && sim.hp < sim.maxHp) {
                sim.hp = Math.min(sim.maxHp, sim.hp + 55);
                st.cooldownSec = 14;
                sim.supplyMessage = 'MEDKIT MÉDICO COLETADO (+55 HP)';
                sim.supplyMessageTimerSec = 2.5;
                soundEngine.playSupplyPickup();
              } else if (st.type === 'vest' && sim.armor < sim.maxArmor) {
                sim.armor = Math.min(sim.maxArmor, sim.armor + 75);
                st.cooldownSec = 14;
                sim.supplyMessage = 'COLETE BALÍSTICO COLETADO (+75 BLINDAGEM)';
                sim.supplyMessageTimerSec = 2.5;
                soundEngine.playSupplyPickup();
              } else if (st.type === 'ammo') {
                WEAPON_ORDER.forEach((wId) => {
                  sim.weaponsState[wId].reserve = WEAPONS_CATALOG[wId].maxReserve;
                });
                st.cooldownSec = 12;
                sim.supplyMessage = 'CAIXA DE MUNIÇÃO COLETADA (RESERVA MÁXIMA)';
                sim.supplyMessageTimerSec = 2.5;
                soundEngine.playSupplyPickup();
              }
            }
          }
        });

        // 9. Enemy AI Physics, Running Limb Animation, Random Weapon Behavior & Billboard Health Bar
        for (let idx = 0; idx < enemies.length; idx++) {
          const enemy = enemies[idx];
          const ePos = enemy.rig.root.position;

          // Billboard the 3D health bar above enemy's head toward camera
          enemy.rig.hpBarGroup.lookAt(camera.position);

          const toPlayer = new THREE.Vector3(
            sim.playerPos.x - ePos.x,
            0,
            sim.playerPos.z - ePos.z
          );
          const distToPlayer = toPlayer.length();

          // Face the player smoothly
          const desiredAngle = Math.atan2(toPlayer.x, toPlayer.z);
          enemy.rig.root.rotation.y = desiredAngle;

          // Decay hit flinch & knockback velocity
          enemy.hitFlinch = THREE.MathUtils.lerp(enemy.hitFlinch, 0, 12 * dt);
          enemy.knockbackVel.multiplyScalar(Math.max(0, 1 - 10 * dt));

          if (enemy.enemyClass === 'target') {
            enemy.strafeTimerSec -= dt;
            if (enemy.strafeTimerSec <= 0) {
              enemy.strafeDir *= -1;
              enemy.strafeTimerSec = 2.2;
            }
            const targetVelX = enemy.strafeDir * enemy.speed;
            enemy.velocity.x = THREE.MathUtils.lerp(enemy.velocity.x, targetVelX, 10 * dt);
            ePos.x += (enemy.velocity.x + enemy.knockbackVel.x) * dt;
            ePos.z += enemy.knockbackVel.z * dt;
            resolvePositionCollision(ePos, 0.7);
            ePos.y = groundAt(ePos.x, ePos.z);

            // Animate running legs on moving target
            if (Math.abs(enemy.velocity.x) > 0.3) {
              enemy.runCyclePhase += dt * 10;
              const swing = Math.sin(enemy.runCyclePhase) * 0.65;
              enemy.rig.leftLegPivot.rotation.x = swing;
              enemy.rig.rightLegPivot.rotation.x = -swing;
            }
            continue;
          }

          // Combat Enemy Tactical Running & Strafe Physics
          enemy.strafeTimerSec -= dt;
          if (enemy.strafeTimerSec <= 0) {
            enemy.strafeDir = Math.random() > 0.5 ? 1 : -1;
            enemy.strafeTimerSec = 1.4 + Math.random() * 1.6;
          }

          // Optimal engagement distance depends on the random weapon in the enemy's hand!
          const optimalDist =
            enemy.equippedWeapon === 'shotgun'
              ? 8.5
              : enemy.equippedWeapon === 'sniper'
              ? 28
              : enemy.equippedWeapon === 'pistol'
              ? 13
              : 17;

          const forwardDir = toPlayer.clone().normalize();
          const strafeVec = new THREE.Vector3(-forwardDir.z, 0, forwardDir.x).multiplyScalar(
            enemy.strafeDir
          );

          const desiredMove = new THREE.Vector3();
          if (distToPlayer > optimalDist + 2.5) {
            // Sprint aggressively toward player
            desiredMove.addScaledVector(forwardDir, 1.0);
          } else if (distToPlayer < optimalDist - 3.0) {
            desiredMove.addScaledVector(forwardDir, -0.75);
          }
          desiredMove.addScaledVector(strafeVec, 0.72);

          // Separation force between nearby enemies so they don't stack inside each other
          for (let j = 0; j < enemies.length; j++) {
            if (idx === j) continue;
            const otherPos = enemies[j].rig.root.position;
            const sepX = ePos.x - otherPos.x;
            const sepZ = ePos.z - otherPos.z;
            const sepDistSq = sepX * sepX + sepZ * sepZ;
            if (sepDistSq < 3.2 && sepDistSq > 0.001) {
              const sepDist = Math.sqrt(sepDistSq);
              desiredMove.x += (sepX / sepDist) * 1.1;
              desiredMove.z += (sepZ / sepDist) * 1.1;
            }
          }

          if (desiredMove.lengthSq() > 0) {
            desiredMove.normalize();
          }

          // Smooth physical acceleration & inertia
          enemy.velocity.x = THREE.MathUtils.lerp(
            enemy.velocity.x,
            desiredMove.x * enemy.speed,
            9 * dt
          );
          enemy.velocity.z = THREE.MathUtils.lerp(
            enemy.velocity.z,
            desiredMove.z * enemy.speed,
            9 * dt
          );

          ePos.x += (enemy.velocity.x + enemy.knockbackVel.x) * dt;
          ePos.z += (enemy.velocity.z + enemy.knockbackVel.z) * dt;
          resolvePositionCollision(ePos, 0.75);
          ePos.y = groundAt(ePos.x, ePos.z);

          // Physical Running Stride Animation (Legs swing, arms counter-swing, torso leans & bobs)
          const currentMoveSpeed = Math.hypot(enemy.velocity.x, enemy.velocity.z);
          if (currentMoveSpeed > 0.4) {
            enemy.runCyclePhase += dt * (currentMoveSpeed * 2.15);
            const swingAngle = Math.sin(enemy.runCyclePhase) * 0.78;
            enemy.rig.leftLegPivot.rotation.x = swingAngle;
            enemy.rig.rightLegPivot.rotation.x = -swingAngle;
            enemy.rig.leftArmPivot.rotation.x = -swingAngle * 0.65;

            // Vertical running bounce + forward sprint lean + hit flinch
            enemy.rig.torsoMesh.position.y =
              1.26 + Math.abs(Math.cos(enemy.runCyclePhase * 2)) * 0.06;
            enemy.rig.torsoMesh.rotation.x = 0.12 - enemy.hitFlinch * 0.32;
          } else {
            enemy.rig.leftLegPivot.rotation.x = THREE.MathUtils.lerp(
              enemy.rig.leftLegPivot.rotation.x,
              0,
              10 * dt
            );
            enemy.rig.rightLegPivot.rotation.x = THREE.MathUtils.lerp(
              enemy.rig.rightLegPivot.rotation.x,
              0,
              10 * dt
            );
            enemy.rig.leftArmPivot.rotation.x = THREE.MathUtils.lerp(
              enemy.rig.leftArmPivot.rotation.x,
              0,
              10 * dt
            );
            enemy.rig.torsoMesh.rotation.x = -enemy.hitFlinch * 0.32;
          }

          // Check Line-of-Sight from Enemy Weapon to Player Eye
          const enemyMuzzlePos = ePos.clone().add(new THREE.Vector3(0, 1.35, 0));
          const dirToPlayerEye = sim.playerPos.clone().sub(enemyMuzzlePos).normalize();
          losRaycaster.set(enemyMuzzlePos, dirToPlayerEye);
          losRaycaster.far = enemyMuzzlePos.distanceTo(sim.playerPos);

          const wallHits = losRaycaster.intersectObjects(raycastTargets, false);
          const hasLineOfSight = wallHits.length === 0 && distToPlayer < 65;

          if (hasLineOfSight) {
            enemy.fireCooldownSec -= dt;
            enemy.rig.laserBeam.visible =
              enemy.equippedWeapon === 'sniper' && enemy.fireCooldownSec < 0.75;

            if (enemy.fireCooldownSec <= 0) {
              enemy.fireCooldownSec = enemy.fireIntervalSec * (0.85 + Math.random() * 0.3);
              enemy.rig.laserBeam.visible = false;
              const dx = ePos.x - sim.playerPos.x;
              const dz = ePos.z - sim.playerPos.z;
              soundEngine.playWeaponFire(enemy.equippedWeapon, { distance: distToPlayer, pan: (dx * Math.cos(sim.yaw) - dz * Math.sin(sim.yaw)) / Math.max(1, distToPlayer) });

              // Show 3D muzzle flash on the enemy's held gun!
              enemy.rig.enemyMuzzleFlash.visible = true;
              enemy.rig.weaponArmPivot.rotation.x = -0.18;
              setTimeout(() => {
                enemy.rig.enemyMuzzleFlash.visible = false;
                enemy.rig.weaponArmPivot.rotation.x = 0;
              }, 65);

              // Fire projectiles matching the enemy's held weapon (Shotgun fires 3 pellets, Sniper fires fast rail bolt, etc.)
              const pelletsCount = enemy.equippedWeapon === 'shotgun' ? 3 : 1;
              const spreadAngle =
                enemy.equippedWeapon === 'shotgun'
                  ? 0.085
                  : enemy.equippedWeapon === 'sniper'
                  ? 0.014
                  : 0.042;
              const projSpeed =
                enemy.equippedWeapon === 'sniper'
                  ? 52
                  : enemy.equippedWeapon === 'shotgun'
                  ? 30
                  : 36;
              const boltColor =
                enemy.equippedWeapon === 'sniper' || enemy.equippedWeapon === 'pistol'
                  ? 0x00f0ff
                  : 0xff5500;

              for (let p = 0; p < pelletsCount; p++) {
                const shotDir = dirToPlayerEye.clone();
                shotDir.x += (Math.random() - 0.5) * spreadAngle;
                shotDir.y += (Math.random() - 0.5) * spreadAngle * 0.6;
                shotDir.z += (Math.random() - 0.5) * spreadAngle;
                shotDir.normalize();

                const boltGeo = new THREE.SphereGeometry(0.11, 8, 8);
                const boltMat = new THREE.MeshBasicMaterial({ color: boltColor });
                const boltMesh = new THREE.Mesh(boltGeo, boltMat);
                boltMesh.position.copy(enemyMuzzlePos);
                scene.add(boltMesh);

                enemyProjectiles.push({
                  mesh: boltMesh,
                  position: enemyMuzzlePos.clone(),
                  velocity: shotDir.multiplyScalar(projSpeed),
                  damage: enemy.damage,
                  lifeSec: 2.8,
                  originPos: ePos.clone(),
                  attackerName: enemy.name,
                });
              }
            }
          } else {
            enemy.rig.laserBeam.visible = false;
          }
        }

        // 10. Update Enemy Projectiles
        for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
          const proj = enemyProjectiles[i];
          proj.lifeSec -= dt;
          if (proj.lifeSec <= 0) {
            scene.remove(proj.mesh);
            enemyProjectiles.splice(i, 1);
            continue;
          }

          const stepVec = proj.velocity.clone().multiplyScalar(dt);
          const stepDist = stepVec.length();

          losRaycaster.set(proj.position, proj.velocity.clone().normalize());
          losRaycaster.far = stepDist;
          const envHits = losRaycaster.intersectObjects(raycastTargets, false);

          if (envHits.length > 0) {
            spawnSparks(envHits[0].point, 0xff5500, 5, 0.8);
            scene.remove(proj.mesh);
            enemyProjectiles.splice(i, 1);
            continue;
          }

          proj.position.add(stepVec);
          proj.mesh.position.copy(proj.position);

          const distToPlayer = proj.position.distanceTo(sim.playerPos);
          if (distToPlayer < 0.78 && sim.hp > 0) {
            scene.remove(proj.mesh);
            enemyProjectiles.splice(i, 1);

            sim.lastDamageTakenTime = now;
            soundEngine.playPlayerHit();

            const armorAbsorb = Math.min(sim.armor, proj.damage * 0.4);
            sim.armor = Math.max(0, sim.armor - armorAbsorb);
            const remainingDmg = proj.damage - armorAbsorb * 0.55;
            sim.hp = Math.max(0, sim.hp - remainingDmg);

            sim.damageFlashAlpha = 0.78;

            const toShooterX = proj.originPos.x - sim.playerPos.x;
            const toShooterZ = proj.originPos.z - sim.playerPos.z;
            const worldAngleToShooter = Math.atan2(toShooterX, -toShooterZ);
            sim.damageDirectionRad = worldAngleToShooter + sim.yaw;

            if (sim.hp <= 0) finishRound('death', proj.attackerName);
          }
        }

        // 11. Passive Reactive Shield Regeneration (after 6s in cover)
        if (now - sim.lastDamageTakenTime > 6000 && sim.armor < sim.maxArmor) {
          sim.armor = Math.min(sim.maxArmor, sim.armor + 10 * dt);
        }

        // 12. Blitz Mode Countdown Timer
        if (sim.gameMode === 'blitz') {
          sim.modeTimerSec = Math.max(0, sim.modeTimerSec - dt);
          if (sim.modeTimerSec <= 0) finishRound('timeout');
        }
      }

      // Update Visual Tracers, Shockwave Rings, Ejected Shell Casings & Spark Particles
      for (let i = tracers.length - 1; i >= 0; i--) {
        const tr = tracers[i];
        tr.lifeSec -= dt;
        if (tr.lifeSec <= 0) {
          scene.remove(tr.mesh);
          tracers.splice(i, 1);
        } else {
          tr.material.opacity = (tr.lifeSec / tr.maxLifeSec) * 0.9;
        }
      }

      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.lifeSec -= dt;
        if (sw.lifeSec <= 0) {
          scene.remove(sw.mesh);
          shockwaves.splice(i, 1);
        } else {
          const progress = 1 - sw.lifeSec / sw.maxLifeSec;
          sw.mesh.scale.setScalar(1 + progress * 3.8);
          sw.material.opacity = (1 - progress) * 0.85;
        }
      }

      for (let i = shellCasings.length - 1; i >= 0; i--) {
        const sc = shellCasings[i];
        sc.lifeSec -= dt;
        if (sc.lifeSec <= 0) {
          scene.remove(sc.mesh);
          shellCasings.splice(i, 1);
        } else {
          sc.velocity.y -= 16 * dt;
          sc.mesh.position.addScaledVector(sc.velocity, dt);
          sc.mesh.rotation.x += sc.rotSpeed.x * dt;
          sc.mesh.rotation.y += sc.rotSpeed.y * dt;
          sc.mesh.rotation.z += sc.rotSpeed.z * dt;
          const casingFloor = groundAt(sc.mesh.position.x, sc.mesh.position.z) + 0.03;
          if (sc.mesh.position.y < casingFloor) {
            sc.mesh.position.y = casingFloor;
            sc.velocity.y = Math.abs(sc.velocity.y) * 0.42;
            sc.velocity.x *= 0.7;
            sc.velocity.z *= 0.7;
          }
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.lifeSec -= dt;
        if (sp.lifeSec <= 0) {
          scene.remove(sp.mesh);
          sparks.splice(i, 1);
        } else {
          sp.velocity.y -= 14 * dt;
          sp.mesh.position.addScaledVector(sp.velocity, dt);
          sp.mesh.scale.setScalar(sp.lifeSec / sp.maxLifeSec);
        }
      }

      // Decay HUD timers
      if (sim.damageFlashAlpha > 0) {
        sim.damageFlashAlpha = Math.max(0, sim.damageFlashAlpha - 1.4 * dt);
      }
      if (sim.hitmarkerTimerSec > 0) {
        sim.hitmarkerTimerSec -= dt;
        if (sim.hitmarkerTimerSec <= 0) sim.hitmarkerState = 'none';
      }
      if (sim.waveAnnouncementTimerSec > 0) {
        sim.waveAnnouncementTimerSec -= dt;
        if (sim.waveAnnouncementTimerSec <= 0) sim.waveAnnouncement = null;
      }
      if (sim.supplyMessageTimerSec > 0) {
        sim.supplyMessageTimerSec -= dt;
        if (sim.supplyMessageTimerSec <= 0) sim.supplyMessage = null;
      }

      // Render 3D Scene
      if (!sim.inLobby) {
        if (postProcessor.smaaPass.enabled || sim.graphicsSettings.bloomEnabled || sim.graphicsSettings.sharpenCasEnabled) postProcessor.composer.render();
        else renderer.render(scene, camera);
        renderedFrames++;
      }

      // Sync Telemetry to React HUD at ~20Hz
      hudSyncAccumulator += dt;
      if (hudSyncAccumulator >= 0.048) {
        hudSyncAccumulator = 0;

        let targetDistanceMeters: number | null = null;
        let targetName: string | null = null;
        let targetHpRatio: number | null = null;
        let targetIsAlly = false;

        const allEnemyMeshes: THREE.Object3D[] = [];
        enemies.forEach((e) => allEnemyMeshes.push(...e.rig.hitMeshes));
        remoteOperatorRigs.forEach((r) => allEnemyMeshes.push(...r.rig.hitMeshes));

        if (allEnemyMeshes.length > 0) {
          const forwardRay = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
          raycaster.set(camera.position, forwardRay);
          raycaster.far = 175;
          const hits = raycaster.intersectObjects([...allEnemyMeshes, ...raycastTargets], false);
          if (hits.length > 0 && hits[0].object.userData?.enemyId) {
            const hitId = hits[0].object.userData.enemyId as string;
            const remoteOp = remoteOperatorRigs.get(hitId);
            if (remoteOp) {
              targetDistanceMeters = Math.round(hits[0].distance);
              targetIsAlly = remoteOp.team === sim.team;
              targetName = `${targetIsAlly ? 'ALIADO' : TEAMS[remoteOp.team].name.toUpperCase()}: ${remoteOp.callsign}`;
              const rpState = sim.netManager?.remotePlayers.get(hitId);
              targetHpRatio = rpState ? Math.max(0, rpState.hp / rpState.maxHp) : 1;
            } else {
              const eObj = enemies.find((e) => e.id === hitId);
              if (eObj) {
                targetDistanceMeters = Math.round(hits[0].distance);
                targetName = eObj.name;
                targetHpRatio = Math.max(0, eObj.hp / eObj.maxHp);
              }
            }
          }
        }

        // Compute Radar Blips rotated to player's look direction (Expanded 65m Radar Range)
        const radarRange = 65;
        const cosYaw = Math.cos(sim.yaw);
        const sinYaw = Math.sin(sim.yaw);
        const radarBlips: RadarBlip[] = [];

        enemies.forEach((e) => {
          const dx = e.rig.root.position.x - sim.playerPos.x;
          const dz = e.rig.root.position.z - sim.playerPos.z;
          const localX = (dx * cosYaw - dz * sinYaw) / radarRange;
          const localZ = (dx * sinYaw + dz * cosYaw) / radarRange;
          const dist = Math.hypot(localX, localZ);
          const clampScale = dist > 0.92 ? 0.92 / dist : 1;
          radarBlips.push({
            id: e.id,
            relX: localX * clampScale,
            relZ: localZ * clampScale,
            enemyClass: e.enemyClass,
            team: e.team,
            isFiring: e.rig.laserBeam.visible || e.rig.enemyMuzzleFlash.visible,
          });
        });

        remoteOperatorRigs.forEach((rRig) => {
          const dx = rRig.rig.root.position.x - sim.playerPos.x;
          const dz = rRig.rig.root.position.z - sim.playerPos.z;
          const localX = (dx * cosYaw - dz * sinYaw) / radarRange;
          const localZ = (dx * sinYaw + dz * cosYaw) / radarRange;
          const dist = Math.hypot(localX, localZ);
          const clampScale = dist > 0.92 ? 0.92 / dist : 1;
          radarBlips.push({
            id: rRig.id,
            relX: localX * clampScale,
            relZ: localZ * clampScale,
            enemyClass: 'operator_pvp',
            team: rRig.team,
            isFiring: false,
            label: rRig.callsign,
          });
        });

        // Compute Supply Item Blips on Radar (Medkits, Vests, Ammo)
        const supplyBlips: SupplyRadarBlip[] = [];
        supplyStations.forEach((st) => {
          if (st.cooldownSec > 0) return;
          const dx = st.position.x - sim.playerPos.x;
          const dz = st.position.z - sim.playerPos.z;
          const localX = (dx * cosYaw - dz * sinYaw) / radarRange;
          const localZ = (dx * sinYaw + dz * cosYaw) / radarRange;
          const dist = Math.hypot(localX, localZ);
          if (dist <= 0.95) {
            supplyBlips.push({
              id: st.id,
              relX: localX,
              relZ: localZ,
              type: st.type,
            });
          }
        });

        const headingDeg = (((-sim.yaw * 180) / Math.PI) % 360 + 360) % 360;
        const baseSpread = sim.isAds ? activeSpec.adsSpread : activeSpec.hipSpread;
        const spreadPx = Math.round((baseSpread + sim.dynamicSpread * 0.4) * 750);

        setTelemetry({
          hp: sim.hp,
          maxHp: sim.maxHp,
          armor: sim.armor,
          maxArmor: sim.maxArmor,
          stamina: sim.stamina,
          activeWeapon: sim.activeWeapon,
          weaponsState: {
            pistol: { ...sim.weaponsState.pistol },
            rifle: { ...sim.weaponsState.rifle },
            shotgun: { ...sim.weaponsState.shotgun },
            sniper: { ...sim.weaponsState.sniper },
            parafal: { ...sim.weaponsState.parafal },
            fal: { ...sim.weaponsState.fal },
          },
          isReloading: sim.isReloading,
          reloadProgress: sim.isReloading
            ? Math.min(1, (now - sim.reloadStartTime) / activeSpec.reloadTimeMs)
            : 0,
          isAds: sim.isAds,
          isSprinting: sim.isSprinting,
          isCrouching: sim.isCrouching,
          isInspecting: sim.isInspecting,
          currentSpreadPx: spreadPx,
          wave: sim.wave,
          enemiesRemaining: enemies.length,
          score: sim.score,
          kills: sim.kills,
          deaths: sim.deaths,
          headshots: sim.headshots,
          shotsFired: sim.shotsFired,
          shotsHit: sim.shotsHit,
          streak: sim.streak,
          damageFlashAlpha: sim.damageFlashAlpha,
          damageDirectionRad: sim.damageDirectionRad,
          hitmarkerState: sim.hitmarkerState,
          radarBlips,
          supplyBlips,
          compassHeadingDeg: headingDeg,
          modeTimerSec: sim.modeTimerSec,
          waveAnnouncement: sim.waveAnnouncement,
          supplyMessage: sim.supplyMessage,
          targetDistanceMeters,
          targetName,
          targetHpRatio,
          targetIsAlly,
          fps: sim.fps,
          renderResolutionLabel: sim.renderResolutionLabel,
          lowFpsWarning: sim.lowFpsWarning,
        });
      }
    };

    animationFrameId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      timers.forEach(timer => window.clearTimeout(timer));
      window.clearInterval(networkHeartbeat);
      window.removeEventListener('blur', clearInput);
      cancelAnimationFrame(animationFrameId);
      netManager.destroy();
      corpses.clear();
      livingSky.dispose();
      window.removeEventListener('keydown', onKeyDown);
      pararMenuControle();
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('resize', onResize);
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      scene.traverse(object => {
        if (object instanceof THREE.Mesh) {
          geometries.add(object.geometry);
          (Array.isArray(object.material) ? object.material : [object.material]).forEach(mat => materials.add(mat));
        }
      });
      geometries.forEach(geometry => geometry.dispose());
      const textures = new Set<THREE.Texture>();
      materials.forEach(material => {
        Object.values(material).forEach(value => { if (value instanceof THREE.Texture) textures.add(value); });
        if (material.userData.normalMap instanceof THREE.Texture) textures.add(material.userData.normalMap);
        material.dispose();
      });
      textures.forEach(texture => texture.dispose());
      postProcessor.composer.dispose();
      postProcessor.bloomPass.dispose();
      postProcessor.casPass.dispose();
      postProcessor.smaaPass.dispose();
      daySky.dispose();
      nightSky.dispose();
      postProcessor.envMapTexture.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
      if (import.meta.env.DEV) delete window.__vanguardDiagnostics;
    };
  }, [selectedMap]);

  const handleSelectWeapon = useCallback((weaponId: WeaponId) => {
    simRef.current.switchWeaponFn(weaponId);
  }, []);

  const handleTriggerReload = useCallback(() => {
    simRef.current.triggerReloadFn();
  }, []);

  const handleToggleMute = useCallback(() => {
    soundEngine.muted = !soundEngine.muted;
    setIsMuted(soundEngine.muted);
  }, []);

  const handleRequestPointerLock = useCallback(() => {
    const canvas = mountRef.current?.querySelector('canvas');
    if (canvas && canvas.requestPointerLock) {
      try {
        const lock = canvas.requestPointerLock();
        if (lock) lock.catch(() => {});
      } catch {
        // ignore if sandbox restricts pointer lock
      }
    }
  }, []);

  const handleResumeCombat = useCallback(() => {
    setIsArmoryOpen(false);
    if (simRef.current.inLobby) return;
    setTimeout(() => {
      handleRequestPointerLock();
    }, 40);
  }, [handleRequestPointerLock]);

  const handleRestartMission = useCallback(() => {
    setIsArmoryOpen(false);
    const sim = simRef.current;
    if (sim.isGameOver && sim.gameMode === 'online_pvp') sim.respawnOnlinePlayerFn();
    else sim.restartMissionFn();
    soundEngine.unlock();
    if (sim.inLobby) return;
    setTimeout(() => {
      handleRequestPointerLock();
    }, 40);
  }, [handleRequestPointerLock]);

  const handleSelectGameMode = useCallback((mode: GameModeId) => {
    setGameMode(mode);
    simRef.current.gameMode = mode;
    if (simRef.current.deployed) simRef.current.restartMissionFn(mode);
  }, []);

  const handleSelectGraphicsPreset = useCallback((presetId: GraphicsPresetId) => {
    const nextSettings = { ...GRAPHICS_PRESETS[presetId], brightness: simRef.current.graphicsSettings.brightness, lightingMode: simRef.current.graphicsSettings.lightingMode };
    setGraphicsSettings(nextSettings);
    simRef.current.applyGraphicsFn(nextSettings);
    simRef.current.lowFpsWarning = false;
  }, []);

  const handleUpdateCustomGraphics = useCallback((partial: Partial<GraphicsSettings>) => {
    setGraphicsSettings((prev) => {
      const updated = { ...prev, ...partial };
      simRef.current.applyGraphicsFn(updated);
      return updated;
    });
  }, []);

  const handleQuickOptimizeGraphics = useCallback(() => {
    const lowPreset = { ...GRAPHICS_PRESETS.low, brightness: simRef.current.graphicsSettings.brightness, lightingMode: simRef.current.graphicsSettings.lightingMode };
    setGraphicsSettings(lowPreset);
    simRef.current.applyGraphicsFn(lowPreset);
    simRef.current.lowFpsWarning = false;
    simRef.current.supplyMessage = 'GRÁFICOS AJUSTADOS PARA O MODO LEVE';
    simRef.current.supplyMessageTimerSec = 2.8;
  }, []);

  const handleCycleLightingMode = useCallback(() => {
    setGraphicsSettings((prev) => {
      const nextMode: GraphicsSettings['lightingMode'] =
        prev.lightingMode === 'floodlight'
          ? 'daylight'
          : prev.lightingMode === 'daylight'
          ? 'tactical_night'
          : 'floodlight';
      const nextLabel =
        nextMode === 'daylight'
          ? 'ILUMINAÇÃO: DIA SOLAR CLARO ATIVADO'
          : nextMode === 'floodlight'
          ? 'ILUMINAÇÃO: HOLOFOTES DE ESTÁDIO ATIVADOS'
          : 'ILUMINAÇÃO: TÁTICO NOTURNO ATIVADO';
      const updated: GraphicsSettings = { ...prev, lightingMode: nextMode };
      simRef.current.applyGraphicsFn(updated);
      simRef.current.supplyMessage = nextLabel;
      simRef.current.supplyMessageTimerSec = 2.4;
      return updated;
    });
  }, []);

  const handleCopyInviteLink = useCallback(async (): Promise<boolean> => {
    const net = simRef.current.netManager;
    if (!net) return false;
    if (simRef.current.gameMode !== 'online_pvp') {
      setGameMode('online_pvp');
      simRef.current.gameMode = 'online_pvp';
      if (simRef.current.deployed) simRef.current.restartMissionFn('online_pvp');
    }
    const url = net.getInviteUrl();
    setInviteUrl(url);
    try {
      await navigator.clipboard.writeText(url);
      simRef.current.supplyMessage = `LINK DA SALA ${net.roomId} COPIADO`;
      simRef.current.supplyMessageTimerSec = 2.5;
      return true;
    } catch {
      setArmoryTab('online');
      setIsArmoryOpen(true);
      simRef.current.supplyMessage = 'Selecione e copie o link no menu Online.';
      return false;
    }
  }, []);

  const handleUpdateCallsign = useCallback((newName: string) => {
    const net = simRef.current.netManager;
    if (!net) return;
    net.setCallsign(newName);
    setLocalCallsign(net.localCallsign);
    simRef.current.supplyMessage = `CALLSIGN ATUALIZADO PARA: ${net.localCallsign}`;
    simRef.current.supplyMessageTimerSec = 2.4;
  }, []);

  const handleJoinRoom = useCallback((newRoomCode: string) => {
    const net = simRef.current.netManager;
    if (!net) return;
    net.joinOrCreateRoom(newRoomCode);
    setRoomId(net.roomId);
    setInviteUrl(net.getInviteUrl());
    simRef.current.supplyMessage = `CONECTADO À SALA ONLINE: ${net.roomId}`;
    simRef.current.supplyMessageTimerSec = 2.8;
  }, []);

  const handleToggleOnlineBots = useCallback(() => {
    setOnlineBotsEnabled((prev) => {
      const next = !prev;
      simRef.current.onlineBotsEnabled = next;
      simRef.current.restartMissionFn(simRef.current.gameMode);
      return next;
    });
  }, []);

  const handleResupplyAll = useCallback(() => {
    simRef.current.resupplyAllFn();
  }, []);

  const handleQuickFireTest = useCallback(() => {
    simRef.current.fireSingleShotFn();
  }, []);

  const handleToggleAds = useCallback(() => {
    simRef.current.isAds = !simRef.current.isAds;
    setTelemetry(previous => ({ ...previous, isAds: simRef.current.isAds }));
  }, []);

  const handleTriggerInspect = useCallback(() => {
    simRef.current.isInspecting = true;
    simRef.current.inspectTimerSec = 2.2;
  }, []);

  const handleDeploy = (team: TeamId, callsign: string) => {
    soundEngine.unlock();
    const sim = simRef.current;
    sim.team = team;
    sim.deployed = true;
    sim.inLobby = false;
    sim.isPaused = false;
    if (sim.netManager) {
      sim.netManager.localColorHex = TEAMS[team].colorHex;
      sim.netManager.setCallsign(callsign);
      setLocalCallsign(sim.netManager.localCallsign);
    }
    setLocalTeam(team);
    setTeamSelectionOpen(false);
    setHasStarted(true);
    setIsArmoryOpen(false);
    sim.restartMissionFn();
    handleRequestPointerLock();
  };

  const handleReturnToMenu = () => {
    if (document.pointerLockElement) document.exitPointerLock();
    simRef.current.leaveMissionFn();
    setIsArmoryOpen(false);
    setIsGameOver(false);
    setHasStarted(false);
    setTeamSelectionOpen(false);
    setDefeatedBy(null);
    setFloatingDamages([]);
  };

  const handleChooseTeam = handleReturnToMenu;

  const handleSelectMap = (mapId: MapId) => {
    if (mapId === selectedMap) return;
    handleReturnToMenu();
    setEngineReady(false);
    setEngineError(null);
    try { localStorage.setItem('vanguard_map', mapId); } catch { /* Optional persistence. */ }
    const url = new URL(window.location.href);
    url.searchParams.set('map', mapId);
    history.replaceState(null, '', url);
    setSelectedMap(mapId);
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#090B0E] select-none">
      {/* 100vw x 100vh 3D WebGL Viewport */}
      <div
        ref={mountRef}
        className="h-full w-full cursor-crosshair"
        title="Clique para travar a mira 3D e disparar"
      />

      {!showLobby && !isGameOver && <>
      {/* Dynamic Ballistic Crosshair, Sniper Scope & Hitmarker */}
      <DynamicCrosshair telemetry={telemetry} />

      {/* Diegetic 4-Corner Tactical HUD (Resizable via hudScale!) */}
      <TacticalHud
        telemetry={telemetry}
        killFeed={killFeed}
        floatingDamages={floatingDamages}
        gameMode={gameMode}
        mapId={selectedMap}
        graphicsPreset={graphicsSettings.preset}
        lightingMode={graphicsSettings.lightingMode}
        hudScale={hudScale}
        localTeam={localTeam}
        networkStatus={networkStatus}
        roomId={roomId}
        localCallsign={localCallsign}
        remotePlayers={remotePlayersList}
        isPointerLocked={isPointerLocked}
        isMuted={isMuted}
        onSelectWeapon={handleSelectWeapon}
        onTriggerReload={handleTriggerReload}
        onToggleAds={handleToggleAds}
        onTriggerInspect={handleTriggerInspect}
        onOpenArmory={(tab) => {
          if (document.pointerLockElement) document.exitPointerLock();
          if (tab) setArmoryTab(tab);
          setIsArmoryOpen(true);
        }}
        onToggleMute={handleToggleMute}
        onCycleLightingMode={handleCycleLightingMode}
        onChangeHudScale={handleChangeHudScale}
        onRequestPointerLock={handleRequestPointerLock}
        onQuickFireTest={handleQuickFireTest}
        onCopyInviteLink={handleCopyInviteLink}
        onQuickOptimizeGraphics={handleQuickOptimizeGraphics}
      />
      </>}

      {showLobby && <DeploymentLobby
        mapId={selectedMap}
        onMap={handleSelectMap}
        initialTeam={localTeam}
        callsign={localCallsign}
        weapon={telemetry.activeWeapon}
        gameMode={gameMode}
        roomId={roomId}
        networkStatus={networkStatus}
        ready={engineReady}
        engineError={engineError}
        muted={isMuted}
        onDeploy={handleDeploy}
        onWeapon={handleSelectWeapon}
        onMode={handleSelectGameMode}
        onSettings={tab => { setArmoryTab(tab); setIsArmoryOpen(true); }}
        onCopyLink={handleCopyInviteLink}
        onMute={handleToggleMute}
      />}

      {/* Tactical Armory, Online Multiplayer, HUD Size & 4K Graphics Modal */}
      {!isGameOver && <ArmoryModal
        mapId={selectedMap}
        onMainMenu={handleReturnToMenu}
        audioVolume={audioVolume}
        onAudioVolume={setAudioVolume}
        echoEnabled={echoEnabled}
        onEchoEnabled={setEchoEnabled}
        isOpen={isArmoryOpen}
        onChooseTeam={handleChooseTeam}
        localTeam={localTeam}
        isGameOver={isGameOver}
        activeTab={armoryTab}
        onChangeTab={setArmoryTab}
        telemetry={telemetry}
        gameMode={gameMode}
        graphicsSettings={graphicsSettings}
        hudScale={hudScale}
        sensitivity={sensitivity}
        isMuted={isMuted}
        networkStatus={networkStatus}
        roomId={roomId}
        inviteUrl={inviteUrl}
        localCallsign={localCallsign}
        remotePlayers={remotePlayersList}
        onlineBotsEnabled={onlineBotsEnabled}
        onSelectWeapon={handleSelectWeapon}
        onSelectGameMode={handleSelectGameMode}
        onSelectGraphicsPreset={handleSelectGraphicsPreset}
        onUpdateCustomGraphics={handleUpdateCustomGraphics}
        onChangeHudScale={handleChangeHudScale}
        onChangeSensitivity={setSensitivity}
        onToggleMute={handleToggleMute}
        onUpdateCallsign={handleUpdateCallsign}
        onJoinRoom={handleJoinRoom}
        onToggleOnlineBots={handleToggleOnlineBots}
        onCopyInviteLink={handleCopyInviteLink}
        onResumeCombat={handleResumeCombat}
        onRestartMission={handleRestartMission}
        onResupplyAll={handleResupplyAll}
      />}
      {isGameOver && !showLobby && <DeathScreen
        reason={endReason} killer={defeatedBy} mapId={selectedMap}
        kills={telemetry.kills} score={telemetry.score}
        onRestart={handleRestartMission} onMenu={handleReturnToMenu}
      />}
    </div>
  );
}

export default App;
