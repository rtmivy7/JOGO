import { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { createGamepadReader } from './gamepad';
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

      if (sh
