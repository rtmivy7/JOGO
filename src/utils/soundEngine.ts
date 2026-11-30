import type { MapId, WeaponId } from '../types/game';
import { distanceVolume, SHOT_SAMPLE_URLS, WEAPON_AUDIO, type ShotSampleId } from './weaponAudio';
import { EMBEDDED_SHOTS } from '../audio/recordings';
import { createEchoBus } from './echo';

class TacticalSoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private bus: DynamicsCompressorNode | null = null;
  private reverbSend: GainNode | null = null;
  private echo: ReturnType<typeof createEchoBus> | null = null;
  private echoEnabled = true;
  private silent = false;
  private volume = 0.55;
  private mapId: MapId = 'favela';
  private buffers = new Map<ShotSampleId, AudioBuffer>();
  private sources = new Set<AudioBufferSourceNode>();
  private loadPromise: Promise<void> | null = null;
  private noise: AudioBuffer | null = null;
  private lastPlayback: 'recorded' | 'fallback' | null = null;
  private lastWeapon: WeaponId | null = null;

  get muted() { return this.silent; }
  set muted(value: boolean) {
    this.silent = value;
    this.updateVolume();
  }

  public setVolume(value: number) {
    this.volume = Math.max(0, Math.min(1, value));
    this.updateVolume();
  }

  public setEnvironment(mapId: MapId) {
    this.mapId = mapId;
    this.echo?.setMap(mapId);
    if (this.reverbSend) this.reverbSend.gain.value = this.echoEnabled ? (mapId === 'arena' ? 0.13 : 0.09) : 0;
  }

  public setEchoEnabled(enabled: boolean) {
    this.echoEnabled = enabled;
    this.echo?.setEnabled(enabled);
    if (this.reverbSend) this.reverbSend.gain.value = enabled ? (this.mapId === 'arena' ? 0.13 : 0.09) : 0;
  }

  public getStatus() {
    return { loadedSamples: [...this.buffers.keys()], lastPlayback: this.lastPlayback, lastWeapon: this.lastWeapon, muted: this.muted, volume: this.volume, echoEnabled: this.echoEnabled, echoTaps: this.echo?.getTapCount() || 0 };
  }

  private updateVolume() {
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(this.silent ? 0 : this.volume, this.ctx.currentTime, 0.012);
  }

  private context() {
    if (this.ctx) return this.ctx;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    const ctx = new AudioCtx();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.silent ? 0 : this.volume;
    this.bus = ctx.createDynamicsCompressor();
    this.bus.threshold.value = -15;
    this.bus.knee.value = 10;
    this.bus.ratio.value = 5;
    this.bus.attack.value = 0.003;
    this.bus.release.value = 0.12;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -4;
    limiter.knee.value = 2;
    limiter.ratio.value = 16;
    limiter.attack.value = 0.001;
    limiter.release.value = 0.08;
    this.bus.connect(limiter);
    limiter.connect(this.master);
    this.master.connect(ctx.destination);
    this.echo = createEchoBus(ctx, this.bus, this.mapId);
    this.echo.setEnabled(this.echoEnabled);

    // A short room impulse adds reflections without delaying the dry shot transient.
    const convolver = ctx.createConvolver();
    const impulse = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 0.45), ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 3.5);
    }
    convolver.buffer = impulse;
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = this.echoEnabled ? (this.mapId === 'arena' ? 0.13 : 0.09) : 0;
    this.reverbSend.connect(convolver);
    convolver.connect(this.bus);
    this.noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.4), ctx.sampleRate);
    const noiseData = this.noise.getChannelData(0);
    for (let i = 0; i < noiseData.length; i++) noiseData[i] = Math.random() * 2 - 1;
    return ctx;
  }

  public preload(): Promise<void> {
    if (this.loadPromise) return this.loadPromise;
    const ctx = this.context();
    if (!ctx) return Promise.resolve();
    this.loadPromise = Promise.all(Object.keys(SHOT_SAMPLE_URLS).map(async id => {
      try {
        const encoded = EMBEDDED_SHOTS[id as ShotSampleId];
        const raw = atob(encoded);
        const bytes = new Uint8Array(raw.length);
        for (let index = 0; index < raw.length; index++) bytes[index] = raw.charCodeAt(index);
        const buffer = await ctx.decodeAudioData(bytes.buffer);
        this.buffers.set(id as ShotSampleId, buffer);
      } catch {
        // A filtered transient remains available if an audio asset cannot be decoded.
      }
    })).then(() => {});
    return this.loadPromise;
  }

  public unlock() {
    const ctx = this.context();
    if (ctx?.state === 'suspended') void ctx.resume().catch(() => {});
    void this.preload();
  }

  public stopCombat() {
    this.sources.forEach(source => { try { source.stop(); } catch { /* Already stopped. */ } });
    this.sources.clear();
  }

  public playWeaponFire(weapon: WeaponId, options: { distance?: number; pan?: number } = {}) {
    if (this.muted) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx || !this.bus) return;
    const profile = WEAPON_AUDIO[weapon];
    this.lastWeapon = weapon;
    const buffer = this.buffers.get(profile.sample);
    const distance = Math.max(0, options.distance || 0);
    if (!buffer) {
      this.lastPlayback = 'fallback';
      this.playNoise(0.18, 1800, 0.38 * distanceVolume(distance), true);
      return;
    }
    this.lastPlayback = 'recorded';
    if (this.sources.size >= 32) this.sources.values().next().value?.stop();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = profile.rate * (0.985 + Math.random() * 0.03);
    const body = ctx.createBiquadFilter();
    body.type = 'lowshelf';
    body.frequency.value = 180;
    body.gain.value = profile.bodyDb;
    const presence = ctx.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.value = weapon === 'pistol' ? 3300 : 2400;
    presence.Q.value = 0.7;
    presence.gain.value = profile.presenceDb;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = Math.max(1200, 16000 / (1 + distance / 22));
    const gain = ctx.createGain();
    gain.gain.value = profile.gain * distanceVolume(distance);
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.max(-0.95, Math.min(0.95, options.pan || 0));
    source.connect(body);
    body.connect(presence);
    presence.connect(filter);
    filter.connect(gain);
    gain.connect(pan);
    pan.connect(this.bus);
    if (this.reverbSend) pan.connect(this.reverbSend);
    const echoSend = ctx.createGain();
    echoSend.gain.value = profile.echoSend;
    pan.connect(echoSend);
    if (this.echo) echoSend.connect(this.echo.input);
    this.sources.add(source);
    source.onended = () => {
      this.sources.delete(source);
      source.disconnect(); body.disconnect(); presence.disconnect(); filter.disconnect(); gain.disconnect(); pan.disconnect(); echoSend.disconnect();
    };
    source.start();
  }

  private playNoise(duration: number, frequency: number, volume: number, echo = false) {
    if (this.muted) return;
    this.unlock();
    const ctx = this.ctx;
    if (!ctx || !this.noise || !this.bus) return;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = 0.65;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    source.connect(filter); filter.connect(gain); gain.connect(this.bus);
    if (echo && this.echo) gain.connect(this.echo.input);
    source.start(); source.stop(ctx.currentTime + duration);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
  }

  public playDryFire() { this.playNoise(0.035, 1900, 0.1); }
  public playWeaponSwitch() { this.playNoise(0.11, 1200, 0.13); }
  public playReloadStart() { this.playNoise(0.17, 800, 0.18); }
  public playReloadComplete() { this.playNoise(0.08, 2300, 0.23); }
  public playPlayerHit() { this.playNoise(0.13, 180, 0.21); }
  public playDeath() { this.stopCombat(); this.playNoise(0.35, 100, 0.15); }
  public playHitmarker(isHeadshot: boolean, isKill: boolean) { this.playNoise(isKill ? 0.075 : 0.04, isHeadshot ? 4200 : 2700, isKill ? 0.12 : 0.07); }
  public playSupplyPickup() { this.playNoise(0.085, 1300, 0.07); }
}

export const soundEngine = new TacticalSoundEngine();
