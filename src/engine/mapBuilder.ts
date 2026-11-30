import type { MapId } from '../types/game';
import { buildFavelaArena } from './favelaBuilder';
import { buildOriginalArena } from './originalArenaBuilder';

export function buildMap(mapId: MapId) {
  return mapId === 'arena' ? buildOriginalArena() : buildFavelaArena();
}