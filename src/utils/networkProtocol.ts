import { isMapId, WEAPON_ORDER, type CharacterDeath, type NetworkPacket } from '../types/game';

export const PROTOCOL_VERSION = 4;
export interface WireEnvelope {
  version: number;
  room: string;
  mid: string;
  senderId: string;
  payload: NetworkPacket;
}

const finite = (value: unknown, limit = 100000) => typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= limit;
const text = (value: unknown, max = 100) => typeof value === 'string' && value.length > 0 && value.length <= max;
const team = (value: unknown) => value === 'policia' || value === 'favela';
const vector = (value: unknown) => Array.isArray(value) && value.length === 3 && value.every(number => finite(number, 1000));

export function isValidDeath(value: unknown, owner: string): value is CharacterDeath {
  if (!value || typeof value !== 'object') return false;
  const death = value as CharacterDeath;
  return text(death.id, 180) && death.playerId === owner && team(death.team)
    && WEAPON_ORDER.includes(death.weapon) && vector(death.position)
    && finite(death.yaw) && finite(death.occurredAt, 1e14) && death.occurredAt > 0
    && (death.ageMs === undefined || (finite(death.ageMs, 1e14) && death.ageMs >= 0));
}

export function isValidEnvelope(value: unknown, room: string): value is WireEnvelope {
  if (!value || typeof value !== 'object') return false;
  const env = value as WireEnvelope;
  if (env.version !== PROTOCOL_VERSION || env.room !== room || !text(env.mid, 180) || !text(env.senderId)) return false;
  const packet = env.payload;
  if (!packet || typeof packet !== 'object') return false;
  switch (packet.type) {
    case 'player_state': {
      const player = packet.player;
      return !!player && player.id === env.senderId && text(player.callsign, 14)
        && isMapId(player.mapId) && (team(player.team) || player.team === null)
        && typeof player.deployed === 'boolean' && (!player.deployed || team(player.team))
        && WEAPON_ORDER.includes(player.weapon) && [player.x, player.y, player.z].every(value => finite(value, 200))
        && [player.yaw, player.pitch, player.hp, player.maxHp, player.armor, player.kills, player.deaths, player.score].every(value => finite(value))
        && player.hp >= 0 && player.hp <= 100 && player.maxHp === 100 && finite(packet.sentAt, 1e14)
        && (player.death === undefined || isValidDeath(player.death, player.id));
    }
    case 'shot_fired': return packet.shooterId === env.senderId && WEAPON_ORDER.includes(packet.weapon) && vector(packet.origin) && vector(packet.target) && /^#[0-9a-fA-F]{6}$/.test(packet.color);
    case 'damage_event': return packet.attackerId === env.senderId && text(packet.victimId) && team(packet.attackerTeam) && WEAPON_ORDER.includes(packet.weapon) && finite(packet.damage, 600) && packet.damage > 0 && typeof packet.isHeadshot === 'boolean';
    case 'kill_event': return packet.victimId === env.senderId && text(packet.killerId) && text(packet.killerCallsign, 14) && text(packet.victimCallsign, 14) && text(packet.weaponCode, 32) && typeof packet.isHeadshot === 'boolean' && finite(packet.distanceMeters, 500) && (packet.death === undefined || isValidDeath(packet.death, packet.victimId));
    case 'respawn_event': return packet.playerId === env.senderId && [packet.x, packet.y, packet.z].every(value => finite(value, 200));
    default: return false;
  }
}