import type { MapId } from '../types/game';

export const ECHO_PRESETS: Record<MapId, { delay: number; gain: number; pan: number; cutoff: number }[]> = {
  favela: [
    { delay: 0.19, gain: 0.24, pan: -0.5, cutoff: 3600 },
    { delay: 0.38, gain: 0.13, pan: 0.6, cutoff: 2400 },
    { delay: 0.64, gain: 0.065, pan: -0.2, cutoff: 1500 },
  ],
  arena: [
    { delay: 0.09, gain: 0.2, pan: -0.35, cutoff: 4800 },
    { delay: 0.19, gain: 0.11, pan: 0.45, cutoff: 3200 },
    { delay: 0.32, gain: 0.05, pan: -0.15, cutoff: 2200 },
  ],
};

export function createEchoBus(context: BaseAudioContext, destination: AudioNode, initialMap: MapId) {
  const input = context.createGain();
  let map = initialMap;
  let enabled = true;
  // Finite taps produce audible reflections without a feedback loop or accumulating gain.
  const taps = Array.from({ length: 3 }, () => {
    const delay = context.createDelay(1);
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 0.5;
    const gain = context.createGain();
    const pan = context.createStereoPanner();
    input.connect(delay);
    delay.connect(filter);
    filter.connect(gain);
    gain.connect(pan);
    pan.connect(destination);
    return { delay, filter, gain, pan };
  });
  const update = () => {
    input.gain.value = enabled ? 1 : 0;
    taps.forEach((tap, index) => {
      const profile = ECHO_PRESETS[map][index];
      tap.delay.delayTime.value = profile.delay;
      tap.gain.gain.value = enabled ? profile.gain : 0;
      tap.pan.pan.value = profile.pan;
      tap.filter.frequency.value = profile.cutoff;
    });
  };
  update();
  return {
    input,
    setMap(value: MapId) { map = value; update(); },
    setEnabled(value: boolean) { enabled = value; update(); },
    getTapCount: () => enabled ? taps.length : 0,
    dispose() {
      input.disconnect();
      taps.forEach(tap => { tap.delay.disconnect(); tap.filter.disconnect(); tap.gain.disconnect(); tap.pan.disconnect(); });
    },
  };
}