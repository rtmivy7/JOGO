import type { WeaponId } from '../types/game';

export type ShotSampleId = 'pistol' | 'rifle' | 'shotgun' | 'sniper' | 'parafal' | 'g3';
export const SHOT_SAMPLE_URLS: Record<ShotSampleId, string> = {
  pistol: '/audio/pistol.wav', rifle: '/audio/rifle.wav', shotgun: '/audio/shotgun.wav', sniper: '/audio/sniper.wav',
  parafal: '/audio/parafal.wav', g3: '/audio/g3.wav',
};
export const WEAPON_AUDIO: Record<WeaponId, { sample: ShotSampleId; rate: number; gain: number; bodyDb: number; presenceDb: number; echoSend: number }> = {
  pistol: { sample: 'pistol', rate: 1.09, gain: 0.58, bodyDb: 0.5, presenceDb: 3.5, echoSend: 0.65 },
  rifle: { sample: 'rifle', rate: 1.04, gain: 0.55, bodyDb: 2, presenceDb: 2, echoSend: 0.78 },
  shotgun: { sample: 'shotgun', rate: 0.94, gain: 0.72, bodyDb: 5, presenceDb: 0.5, echoSend: 1 },
  sniper: { sample: 'sniper', rate: 0.9, gain: 0.7, bodyDb: 4, presenceDb: 2.5, echoSend: 1.05 },
  parafal: { sample: 'parafal', rate: 0.97, gain: 0.61, bodyDb: 3.5, presenceDb: 1.8, echoSend: 0.95 },
  fal: { sample: 'g3', rate: 1.02, gain: 0.63, bodyDb: 3, presenceDb: 1.2, echoSend: 0.9 },
};

export function distanceVolume(distance: number) {
  return 1 / (1 + Math.max(0, distance) / 18);
}