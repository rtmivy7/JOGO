export type WeaponId = 'pistol' | 'rifle' | 'shotgun' | 'sniper' | 'parafal' | 'fal';

export type TeamId = 'policia' | 'favela';

export const TEAMS = {
  policia: { name: 'Polícia', color: '#70b9ed', colorHex: 0x70b9ed, base: 'Acesso sul', code: '01' },
  favela: { name: 'Favela', color: '#eeb17a', colorHex: 0xeeb17a, base: 'Acesso norte', code: '02' },
} satisfies Record<TeamId, { name: string; color: string; colorHex: number; base: string; code: string }>;

export type MapId = 'favela' | 'arena';
export const MAP_ID: MapId = 'favela';
export const MAPS = {
  favela: { name: 'Morro do Sol', label: 'Favela em colina', image: '/images/morro-do-sol.jpg', description: 'Vielas em subida, casas nas encostas e combate em diferentes alturas.', location: 'RIO DE JANEIRO, BRASIL' },
  arena: { name: 'Arena original', label: 'Complexo de treino', image: '/images/arena-original.jpg', description: 'O mapa industrial original, com terreno plano, pilares e coberturas.', location: 'COMPLEXO VANGUARD' },
} satisfies Record<MapId, { name: string; label: string; image: string; description: string; location: string }>;

export function isMapId(value: unknown): value is MapId {
  return value === 'favela' || value === 'arena';
}

export function canDamageTeam(attacker: TeamId | null, victim: TeamId | null) {
  return attacker !== null && victim !== null && attacker !== victim;
}

export type GameModeId = 'online_pvp' | 'survival' | 'blitz' | 'range';

export type GraphicsPresetId = 'low' | 'medium' | 'high' | 'ultra' | '4k';

export type ArenaLightingMode = 'floodlight' | 'daylight' | 'tactical_night';

export interface GraphicsSettings {
  preset: GraphicsPresetId;
  label: string;
  subtitle: string;
  resolutionScale: number; // 0.65 to 2.25 (4K supersampling)
  shadowQuality: 'off' | 'low' | 'medium' | 'high' | 'ultra_4k';
  shadowMapSize: number;
  bloomEnabled: boolean;
  bloomStrength: number;
  sharpenCasEnabled: boolean;
  pbrEnvReflections: boolean;
  normalMapsEnabled: boolean;
  particleDensity: number; // 0.35 to 1.8
  maxLights: number;
  toneMappingExposure: number;
  brightness: number; // 0.8 to 1.8 (1.35 default for bright high-visibility combat)
  lightingMode: ArenaLightingMode;
  autoAdaptFps: boolean;
}

export const GRAPHICS_PRESETS: Record<GraphicsPresetId, GraphicsSettings> = {
  low: {
    preset: 'low',
    label: 'BAIXO // DESEMPENHO MÁXIMO',
    subtitle: 'Menor resolução e sem pós-processamento para dispositivos modestos.',
    resolutionScale: 0.7,
    shadowQuality: 'off',
    shadowMapSize: 512,
    bloomEnabled: false,
    bloomStrength: 0,
    sharpenCasEnabled: false,
    pbrEnvReflections: false,
    normalMapsEnabled: false,
    particleDensity: 0.4,
    maxLights: 0,
    toneMappingExposure: 1.05,
    brightness: 1.0,
    lightingMode: 'floodlight',
    autoAdaptFps: true,
  },
  medium: {
    preset: 'medium',
    label: 'MÉDIO // HD EQUILIBRADO',
    subtitle: 'Texturas detalhadas, sombras e suavização de bordas equilibradas.',
    resolutionScale: 1.0,
    shadowQuality: 'low',
    shadowMapSize: 1024,
    bloomEnabled: false,
    bloomStrength: 0,
    sharpenCasEnabled: false,
    pbrEnvReflections: true,
    normalMapsEnabled: true,
    particleDensity: 0.75,
    maxLights: 6,
    toneMappingExposure: 1.08,
    brightness: 1.0,
    lightingMode: 'floodlight',
    autoAdaptFps: true,
  },
  high: {
    preset: 'high',
    label: 'ALTO // FULL HD 1080P REALISTA',
    subtitle: 'Texturas PBR com relevo Normal Map, iluminação equilibrada, sombras 2K e Bloom',
    resolutionScale: 1.35,
    shadowQuality: 'medium',
    shadowMapSize: 2048,
    bloomEnabled: true,
    bloomStrength: 0.18,
    sharpenCasEnabled: true,
    pbrEnvReflections: true,
    normalMapsEnabled: true,
    particleDensity: 1.0,
    maxLights: 8,
    toneMappingExposure: 1.1,
    brightness: 1.0,
    lightingMode: 'floodlight',
    autoAdaptFps: false,
  },
  ultra: {
    preset: 'ultra',
    label: 'ULTRA // QHD 2K CINEMATOGRÁFICO',
    subtitle: 'Reflexos metálicos HDRI em tempo real, ACES Tone Mapping e Pós-Processamento',
    resolutionScale: 1.75,
    shadowQuality: 'high',
    shadowMapSize: 2048,
    bloomEnabled: true,
    bloomStrength: 0.22,
    sharpenCasEnabled: true,
    pbrEnvReflections: true,
    normalMapsEnabled: true,
    particleDensity: 1.35,
    maxLights: 10,
    toneMappingExposure: 1.12,
    brightness: 1.0,
    lightingMode: 'floodlight',
    autoAdaptFps: false,
  },
  '4k': {
    preset: '4k',
    label: '4K EXTREMO // ULTRA HD 2160P PBR',
    subtitle: 'Supersampling 4K, Sombras 4096px, Iluminação Global HDRI, CAS Sharpening & Bloom',
    resolutionScale: 2.25,
    shadowQuality: 'ultra_4k',
    shadowMapSize: 4096,
    bloomEnabled: true,
    bloomStrength: 0.25,
    sharpenCasEnabled: true,
    pbrEnvReflections: true,
    normalMapsEnabled: true,
    particleDensity: 1.75,
    maxLights: 12,
    toneMappingExposure: 1.15,
    brightness: 1.0,
    lightingMode: 'floodlight',
    autoAdaptFps: false,
  },
};

export const GRAPHICS_PRESET_ORDER: GraphicsPresetId[] = ['low', 'medium', 'high', 'ultra', '4k'];

export interface CharacterDeath {
  id: string;
  playerId: string;
  position: [number, number, number];
  yaw: number;
  weapon: WeaponId;
  team: TeamId;
  occurredAt: number;
  ageMs?: number;
}

export interface RemotePlayerState {
  id: string;
  callsign: string;
  team: TeamId | null;
  deployed: boolean;
  mapId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  weapon: WeaponId;
  hp: number;
  maxHp: number;
  armor: number;
  isCrouching: boolean;
  isAds: boolean;
  kills: number;
  deaths: number;
  score: number;
  colorHex: number;
  lastUpdated: number;
  pingMs: number;
  death?: CharacterDeath;
}

export type NetworkPacket =
  | {
      type: 'player_state';
      player: RemotePlayerState;
      sentAt: number;
    }
  | {
      type: 'shot_fired';
      shooterId: string;
      shooterCallsign: string;
      weapon: WeaponId;
      origin: [number, number, number];
      target: [number, number, number];
      color: string;
    }
  | {
      type: 'damage_event';
      attackerId: string;
      attackerCallsign: string;
      attackerTeam: TeamId;
      victimId: string;
      weapon: WeaponId;
      damage: number;
      isHeadshot: boolean;
    }
  | {
      type: 'kill_event';
      killerId: string;
      killerCallsign: string;
      victimId: string;
      victimCallsign: string;
      weaponCode: string;
      isHeadshot: boolean;
      distanceMeters: number;
      death?: CharacterDeath;
    }
  | {
      type: 'respawn_event';
      playerId: string;
      x: number;
      y: number;
      z: number;
    };

export interface WeaponSpec {
  id: WeaponId;
  slot: 1 | 2 | 3 | 4 | 5 | 6;
  code: string;
  name: string;
  category: string;
  caliber: string;
  fireMode: 'SEMI' | 'AUTO' | 'PUMP' | 'BOLT';
  fireModeLabel: string;
  damage: number;
  headshotMultiplier: number;
  pellets: number;
  rpm: number;
  fireIntervalMs: number;
  magSize: number;
  maxReserve: number;
  reloadTimeMs: number;
  hipSpread: number;
  adsSpread: number;
  recoilKick: number;
  adsFov: number;
  scopeZoom?: number;
  tracerColor: string;
  accentColor: string;
  rangeMeters: number;
  mobility: number;
  description: string;
  tacticalTrait: string;
  normalizedStats: {
    damage: number;
    fireRate: number;
    accuracy: number;
    range: number;
    mobility: number;
  };
}

export interface WeaponRuntimeState {
  mag: number;
  reserve: number;
}

export type EnemyClassId = 'assault' | 'flanker' | 'marksman' | 'juggernaut' | 'target' | 'operator_pvp';

export interface KillFeedEntry {
  id: string;
  killerName?: string;
  weaponCode: string;
  enemyName: string;
  isHeadshot: boolean;
  points: number;
  distanceMeters: number;
  timestamp: number;
  isPvP?: boolean;
}

export interface FloatingDamage {
  id: string;
  x: number; // percentage 0..100
  y: number; // percentage 0..100
  amount: number;
  isHeadshot: boolean;
  isKill: boolean;
}

export interface RadarBlip {
  id: string;
  relX: number; // -1..1 relative to player look orientation
  relZ: number; // -1..1 relative to player look orientation
  enemyClass: EnemyClassId;
  isFiring: boolean;
  label?: string;
  team?: TeamId;
}

export interface SupplyRadarBlip {
  id: string;
  relX: number;
  relZ: number;
  type: 'ammo' | 'medkit' | 'vest';
}

export interface PlayerHudTelemetry {
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  stamina: number;
  activeWeapon: WeaponId;
  weaponsState: Record<WeaponId, WeaponRuntimeState>;
  isReloading: boolean;
  reloadProgress: number; // 0..1
  isAds: boolean;
  isSprinting: boolean;
  isCrouching: boolean;
  isInspecting: boolean;
  currentSpreadPx: number;
  wave: number;
  enemiesRemaining: number;
  score: number;
  kills: number;
  deaths: number;
  headshots: number;
  shotsFired: number;
  shotsHit: number;
  streak: number;
  damageFlashAlpha: number;
  damageDirectionRad: number | null; // angle relative to player facing
  hitmarkerState: 'none' | 'hit' | 'headshot' | 'kill';
  radarBlips: RadarBlip[];
  supplyBlips: SupplyRadarBlip[];
  compassHeadingDeg: number;
  modeTimerSec: number;
  waveAnnouncement: string | null;
  supplyMessage: string | null;
  targetDistanceMeters: number | null;
  targetName: string | null;
  targetHpRatio: number | null;
  targetIsAlly?: boolean;
  fps: number;
  renderResolutionLabel: string;
  lowFpsWarning: boolean;
}

export const WEAPONS_CATALOG: Record<WeaponId, WeaponSpec> = {
  fal: {
    id: 'fal',
    slot: 6,
    code: 'G3',
    name: '7.62',
    category: 'FUZIL DE BATALHA / CORONHA FIXA',
    caliber: '7.62 × 51 mm',
    fireMode: 'AUTO',
    fireModeLabel: 'AUTOMÁTICO',
    damage: 43,
    headshotMultiplier: 2.0,
    pellets: 1,
    rpm: 600,
    fireIntervalMs: 100,
    magSize: 20,
    maxReserve: 120,
    reloadTimeMs: 2300,
    hipSpread: 0.016,
    adsSpread: 0.0025,
    recoilKick: 0.035,
    adsFov: 48,
    tracerColor: '#ffd59b',
    accentColor: '#b9c6ad',
    rangeMeters: 110,
    mobility: 0.88,
    description: 'G3 com coronha fixa, guarda-mão alongado, carregador reto e acabamento preto fosco. Mantém o slot 6, sem substituir a Parafal.',
    tacticalTrait: '20 cartuchos • Mira de ferro • Coronha fixa',
    normalizedStats: { damage: 75, fireRate: 76, accuracy: 86, range: 90, mobility: 72 },
  },
  parafal: {
    id: 'parafal',
    slot: 5,
    code: 'PARAFAL',
    name: '7.62',
    category: 'FUZIL DE BATALHA',
    caliber: '7.62 × 51 mm',
    fireMode: 'AUTO',
    fireModeLabel: 'AUTOMÁTICO',
    damage: 42,
    headshotMultiplier: 2.0,
    pellets: 1,
    rpm: 600,
    fireIntervalMs: 100,
    magSize: 20,
    maxReserve: 120,
    reloadTimeMs: 2200,
    hipSpread: 0.017,
    adsSpread: 0.0025,
    recoilKick: 0.038,
    adsFov: 28,
    scopeZoom: 3,
    tracerColor: '#ffd59b',
    accentColor: '#eeb17a',
    rangeMeters: 100,
    mobility: 0.9,
    description: 'Acabamento preto, coronha tubular vazada e luneta 3x. Use o botão direito do mouse ou V para ampliar a visão e mirar pela luneta.',
    tacticalTrait: '20 cartuchos • Luneta 3x • Disponível para os dois times',
    normalizedStats: { damage: 74, fireRate: 76, accuracy: 84, range: 88, mobility: 74 },
  },
  pistol: {
    id: 'pistol',
    slot: 1,
    code: 'KVX-45',
    name: 'VORTEX TÁTICA',
    category: 'PISTOLA SEMI-AUTOMÁTICA',
    caliber: '.45 ACP SOBRECARGA',
    fireMode: 'SEMI',
    fireModeLabel: 'SEMI-AUTOMÁTICO',
    damage: 45,
    headshotMultiplier: 2.5,
    pellets: 1,
    rpm: 430,
    fireIntervalMs: 140,
    magSize: 15,
    maxReserve: 120,
    reloadTimeMs: 1150,
    hipSpread: 0.007,
    adsSpread: 0.0015,
    recoilKick: 0.032,
    adsFov: 58,
    tracerColor: '#00F0FF',
    accentColor: '#00F0FF',
    rangeMeters: 45,
    mobility: 1.06,
    description:
      'Armamento secundário de resposta rápida com módulo laser sub-cano e ferrolho aliviado. Altíssimo multiplicador de dano crítico na cabeça e recarga ultrarrápida.',
    tacticalTrait: 'Saque Imediato • Crítico 2.5x • Munição Reserva Estendida',
    normalizedStats: {
      damage: 52,
      fireRate: 62,
      accuracy: 86,
      range: 55,
      mobility: 98,
    },
  },
  rifle: {
    id: 'rifle',
    slot: 2,
    code: 'M4-VANGUARD',
    name: 'SPECTRE CARBINE',
    category: 'RIFLE DE ASSALTO',
    caliber: '6.8×51mm FURY',
    fireMode: 'AUTO',
    fireModeLabel: 'AUTOMÁTICO CONTÍNUO',
    damage: 35,
    headshotMultiplier: 2.2,
    pellets: 1,
    rpm: 700,
    fireIntervalMs: 85,
    magSize: 32,
    maxReserve: 192,
    reloadTimeMs: 1750,
    hipSpread: 0.015,
    adsSpread: 0.0028,
    recoilKick: 0.024,
    adsFov: 46,
    tracerColor: '#FF7700',
    accentColor: '#FF5500',
    rangeMeters: 75,
    mobility: 0.96,
    description:
      'Carabina tática padrão de operações especiais. Equilíbrio letal entre cadência de tiro sustentada, controle de recuo vertical e ótica holográfica reflexiva.',
    tacticalTrait: 'Fogo Sustentado 700 RPM • Mira Holográfica • Versatilidade Total',
    normalizedStats: {
      damage: 64,
      fireRate: 88,
      accuracy: 79,
      range: 76,
      mobility: 82,
    },
  },
  shotgun: {
    id: 'shotgun',
    slot: 3,
    code: 'SG-12 BREACHER',
    name: 'BREACHER CQB',
    category: 'ESCOPETA DE COMBATE',
    caliber: '12-GAUGE MAGNUM (8 BALINS)',
    fireMode: 'PUMP',
    fireModeLabel: 'DISPERSÃO MULTI-PROJETIL',
    damage: 23,
    headshotMultiplier: 1.75,
    pellets: 8,
    rpm: 95,
    fireIntervalMs: 630,
    magSize: 8,
    maxReserve: 56,
    reloadTimeMs: 2050,
    hipSpread: 0.064,
    adsSpread: 0.038,
    recoilKick: 0.095,
    adsFov: 60,
    tracerColor: '#FF3D00',
    accentColor: '#FF2A00',
    rangeMeters: 22,
    mobility: 0.92,
    description:
      'Escopeta pesada de invasão que dispara uma nuvem incendiária de 8 balins de tungstênio por cartucho. Devastadora em curta distância contra unidades blindadas.',
    tacticalTrait: '8 Balins Simultâneos (184 Dano Máx) • Choque Balístico CQB',
    normalizedStats: {
      damage: 96,
      fireRate: 30,
      accuracy: 42,
      range: 28,
      mobility: 76,
    },
  },
  sniper: {
    id: 'sniper',
    slot: 4,
    code: 'SR-99 LONGBOW',
    name: 'LONGBOW RAILGUN',
    category: 'RIFLE DE PRECISÃO ANTIMATERIAL',
    caliber: '12.7×99mm HIPERSÔNICO',
    fireMode: 'BOLT',
    fireModeLabel: 'FEIXE ELETROMAGNÉTICO',
    damage: 140,
    headshotMultiplier: 2.6,
    pellets: 1,
    rpm: 56,
    fireIntervalMs: 1050,
    magSize: 5,
    maxReserve: 35,
    reloadTimeMs: 2350,
    hipSpread: 0.034,
    adsSpread: 0.0002,
    recoilKick: 0.135,
    adsFov: 21,
    tracerColor: '#00F0FF',
    accentColor: '#38BDF8',
    rangeMeters: 150,
    mobility: 0.85,
    description:
      'Rifle de precisão acelerado por trilho magnético com luneta telemetrica de alto zoom (21° FOV). Perfura blindagens pesadas e elimina alvos com um único disparo crítico.',
    tacticalTrait: 'Zoom Óptico 3.5x • Trilha Ionizada • Abate Instantâneo Headshot',
    normalizedStats: {
      damage: 100,
      fireRate: 18,
      accuracy: 100,
      range: 100,
      mobility: 62,
    },
  },
};

export const WEAPON_ORDER: WeaponId[] = ['pistol', 'rifle', 'shotgun', 'sniper', 'parafal', 'fal'];

export interface GameModeConfig {
  id: GameModeId;
  title: string;
  subtitle: string;
  badge: string;
  description: string;
}

export const GAME_MODES: Record<GameModeId, GameModeConfig> = {
  online_pvp: {
    id: 'online_pvp',
    title: 'ONLINE POR EQUIPES',
    subtitle: 'Polícia vs Favela / Morro do Sol',
    badge: 'ONLINE AO VIVO',
    description:
      'Compartilhe o link, escolha Polícia ou Favela e entre no Morro do Sol. Fogo amigo desativado. Ambos os times têm acesso ao mesmo arsenal.',
  },
  survival: {
    id: 'survival',
    title: 'OPERAÇÃO: TROCA DE TIROS',
    subtitle: 'Combate Tático por Ondas em 3D',
    badge: 'COMBATE REAL',
    description:
      'Esquadrões hostis patrulham a arena, buscam cobertura e disparam contra sua posição. Use paredes balísticas, alterne armamentos e elimine todas as forças.',
  },
  blitz: {
    id: 'blitz',
    title: 'ASSALTO: CONTRA O RELÓGIO',
    subtitle: '90 Segundos de Alta Intensidade',
    badge: 'TIME ATTACK',
    description:
      'Incursão acelerada com reforços contínuos e bônus de tempo por Headshot. Maximize sua pontuação antes do cronômetro zerar.',
  },
  range: {
    id: 'range',
    title: 'LABORATÓRIO BALÍSTICO',
    subtitle: 'Estande de Tiro & Teste de Arsenal',
    badge: 'TREINO LIVRE',
    description:
      'Teste o padrão de recuo, dispersão de balins, zoom óptico e dano de cada arma em alvos táticos móveis e drones em múltiplas distâncias.',
  },
};
