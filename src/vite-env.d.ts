/// <reference types="vite/client" />

interface Window {
  __vanguardDiagnostics?: () => {
    team: import('./types/game').TeamId | null;
    deployed: boolean;
    paused: boolean;
    mapId: import('./types/game').MapId;
    gameOver: boolean;
    groundHeight: number;
    audio: { loadedSamples: string[]; lastPlayback: 'recorded' | 'fallback' | null; lastWeapon: import('./types/game').WeaponId | null; muted: boolean; volume: number; echoEnabled: boolean; echoTaps: number };
    corpses: { count: number; equipmentCount: number; bodies: { id: string; remainingMs: number; position: number[]; fallen: boolean }[] };
    sky: { sunVisible: boolean; clouds: number; birds: number; birdPosition: number[] };
    hasChristLandmark: boolean;
    cameraFov: number;
    look: { yaw: number; pitch: number };
    targets: { id: string; x: number; y: number; z: number; hp: number }[];
    graphicsPreset: import('./types/game').GraphicsPresetId;
    antialiasingEnabled: boolean;
    position: { x: number; y: number; z: number };
    weapon: import('./types/game').WeaponId;
    isAds: boolean;
    hp: number;
    armor: number;
    mag: number;
    kills: number;
    enemyCount: number;
    enemyWeapons: string[];
    remoteTeams: (import('./types/game').TeamId | null)[];
    localPlayerId: string | null;
    frames: number;
  };
}