import type { MapId, TeamId } from '../types/game';

export const MAP_HALF_SIZE = 78;
export const MAP_PLAYER_LIMIT = 75.5;
export const STREET_CENTERS = [-60, -30, 0, 30, 60];

export const TEAM_SPAWNS: Record<TeamId, { x: number; z: number; yaw: number }[]> = {
  policia: [{ x: -2, z: 51, yaw: 0 }, { x: -4, z: 56, yaw: 0 }, { x: 3, z: 61, yaw: 0 }],
  favela: [{ x: 2, z: -51, yaw: Math.PI }, { x: 4, z: -56, yaw: Math.PI }, { x: -3, z: -61, yaw: Math.PI }],
};

export function getTeamSpawn(team: TeamId, index = 0) {
  const points = TEAM_SPAWNS[team];
  return points[Math.abs(index) % points.length];
}

export function getGroundHeight(mapId: MapId, x: number, z: number): number {
  if (mapId === 'arena') return 0;
  const t = Math.max(0, Math.min(1, (78 - z) / 156));
  const hillside = 32 * t * t * (3 - 2 * t);
  const crown = 6 * Math.sin(Math.PI * t) * Math.exp(-(x * x) / 3600);
  return hillside + crown;
}

export function getSpawnOnMap(mapId: MapId, team: TeamId, index = 0) {
  const spawn = getTeamSpawn(team, index);
  return { ...spawn, y: getGroundHeight(mapId, spawn.x, spawn.z) + 1.72 };
}

// A seeded generator keeps cover and decorations identical on every device.
export function createMapRandom(seed = 72651) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}