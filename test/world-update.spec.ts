import { expect, test, type Page } from '@playwright/test';
import * as THREE from 'three';
import { createParafalModel } from '../src/engine/parafalModel';
import { CorpseManager, CORPSE_LIFETIME_MS } from '../src/engine/corpseManager';
import { createEnemyUnitMesh } from '../src/engine/arenaBuilder';
import { createLivingSky } from '../src/engine/livingSky';
import { createChristLandmark, CHRIST_PEAK } from '../src/engine/christLandmark';
import { ECHO_PRESETS } from '../src/utils/echo';
import { WEAPON_AUDIO } from '../src/utils/weaponAudio';
import { WEAPONS_CATALOG } from '../src/types/game';
import { isValidDeath, PROTOCOL_VERSION } from '../src/utils/networkProtocol';

function canvasDocument() {
  const previous = globalThis.document;
  const context = new Proxy<Record<string, unknown>>({}, { get: (target, key: string) => {
    if (key === 'createRadialGradient' || key === 'createLinearGradient') return () => ({ addColorStop() {} });
    return target[key] ?? (() => {});
  } });
  Object.defineProperty(globalThis, 'document', { configurable: true, writable: true, value: { createElement: () => ({ width: 0, height: 0, getContext: () => context }) } });
  return () => Object.defineProperty(globalThis, 'document', { configurable: true, writable: true, value: previous });
}

async function enter(page: Page, mode = 'range') {
  await page.getByText('PRONTO PARA JOGAR', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'CONFIGURAÇÕES', exact: true }).click();
  await page.getByRole('button', { name: 'MODO LEVE (PC FRACO/CELULAR)' }).click();
  await page.getByRole('button', { name: 'APLICAR GRÁFICOS E VOLTAR AO COMBATE' }).click();
  await page.getByRole('combobox', { name: 'Modo de jogo' }).selectOption(mode);
  await page.getByRole('button', { name: 'POLÍCIA Acesso sul' }).click();
  await page.getByRole('button', { name: 'ENTRAR NA OPERAÇÃO' }).click();
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics?.().frames)).toBeGreaterThan(2);
}

test('Parafal has a black physical scope and three-times camera zoom', () => {
  const rig = createParafalModel();
  const scope = rig.root.getObjectByName('parafal-scope');
  expect(scope).toBeInstanceOf(THREE.Group);
  expect(scope!.userData.zoom).toBe(3);
  const magnification = Math.tan(THREE.MathUtils.degToRad(74 / 2)) / Math.tan(THREE.MathUtils.degToRad(WEAPONS_CATALOG.parafal.adsFov / 2));
  expect(magnification).toBeGreaterThan(2.9);
  expect(magnification).toBeLessThan(3.1);
});

test('corpses settle on the terrain and all equipment expires at fifteen seconds', () => {
  const restore = canvasDocument();
  try {
    let now = 0;
    const scene = new THREE.Scene();
    const corpses = new CorpseManager(scene, () => 0, undefined, () => now);
    const rig = createEnemyUnitMesh('test-body', 'assault', undefined, undefined, 'parafal', 'favela');
    corpses.spawn({ id: 'death-test', position: new THREE.Vector3(2, 0, 4), yaw: 0.4, weapon: 'parafal', rig, team: 'favela' });
    expect(corpses.getStatus().count).toBe(1);
    expect(corpses.getStatus().equipmentCount).toBe(3);
    expect(rig.hpBarGroup.parent).toBeNull();
    now = 1000;
    corpses.update();
    expect(corpses.getStatus().bodies[0].fallen).toBe(true);
    for (const name of ['fallen-character', 'dropped-weapon', 'dropped-vest', 'dropped-ammo']) {
      const object = scene.getObjectByName(name)!;
      expect(object).toBeTruthy();
      expect(new THREE.Box3().setFromObject(object).min.y).toBeGreaterThanOrEqual(-0.01);
    }
    now = CORPSE_LIFETIME_MS - 1;
    corpses.update();
    expect(corpses.getStatus().count).toBe(1);
    now = CORPSE_LIFETIME_MS;
    corpses.update();
    expect(corpses.getStatus().equipmentCount).toBe(0);
    expect(scene.getObjectByName('fallen-character')).toBeUndefined();
    expect(scene.children).toHaveLength(0);
    expect(corpses.spawn({ id: 'death-test', position: new THREE.Vector3(), yaw: 0, weapon: 'pistol' })).toBe(false);
    corpses.clear();
  } finally { restore(); }
});

test('Christ stands on the mountain summit and the sky has animated wildlife', () => {
  const restore = canvasDocument();
  try {
    const landmark = createChristLandmark();
    landmark.updateMatrixWorld(true);
    const statue = landmark.getObjectByName('cristo-redentor')!;
    const mountain = landmark.getObjectByName('cristo-mountain')!;
    const statueBox = new THREE.Box3().setFromObject(statue);
    const peakBox = new THREE.Box3().setFromObject(mountain);
    expect(statueBox.min.y).toBeCloseTo(peakBox.max.y, 3);
    expect(statue.position.y).toBe(CHRIST_PEAK.y);
    expect(statueBox.max.x - statueBox.min.x).toBeGreaterThan(25);
    const sky = createLivingSky();
    const before = sky.getStatus().birdPosition;
    sky.update(2);
    expect(sky.getStatus().birds).toBe(10);
    expect(sky.getStatus().clouds).toBe(9);
    expect(sky.getStatus().birdPosition).not.toEqual(before);
    expect(sky.getStatus().sunVisible).toBe(true);
    sky.setNight(true);
    expect(sky.getStatus().sunVisible).toBe(false);
    sky.dispose();
  } finally { restore(); }
});

test('six weapon profiles and bounded echoes use distinct recordings', () => {
  expect(new Set(Object.values(WEAPON_AUDIO).map(profile => profile.sample)).size).toBe(6);
  for (const taps of Object.values(ECHO_PRESETS)) {
    expect(taps).toHaveLength(3);
    expect(taps[0].delay).toBeLessThan(taps[1].delay);
    expect(taps[1].gain).toBeGreaterThan(taps[2].gain);
    expect(taps.reduce((sum, tap) => sum + tap.gain, 0)).toBeLessThan(0.5);
  }
  expect(isValidDeath({ id: 'bad', playerId: 'other', position: [0, 0, 0], yaw: 0, weapon: 'parafal', team: 'policia', occurredAt: Date.now() }, 'owner')).toBe(false);
});

test('Parafal aiming activates the scope, sky is alive and echo can be toggled', async ({ page }) => {
  await page.goto('/?map=favela');
  await enter(page);
  const sky = await page.evaluate(() => window.__vanguardDiagnostics!());
  expect(sky.hasChristLandmark).toBe(true);
  expect(sky.sky.sunVisible).toBe(true);
  expect(sky.sky.birds).toBe(10);
  await page.keyboard.press('Digit5');
  await page.keyboard.press('KeyV');
  await expect(page.getByTestId('parafal-scope')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics!().cameraFov)).toBeLessThan(30);
  await page.screenshot({ path: '.artifacts/parafal-scope.png' });
  await page.keyboard.press('KeyV');
  await expect(page.getByTestId('parafal-scope')).toHaveCount(0);
  await page.mouse.down(); await page.mouse.up();
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics!().audio.lastWeapon)).toBe('parafal');
  expect((await page.evaluate(() => window.__vanguardDiagnostics!())).audio.echoTaps).toBe(3);
  await page.keyboard.press('Tab');
  await page.getByRole('button', { name: '1. ARSENAL & MODOS DE TIRO' }).click();
  await page.getByRole('checkbox', { name: 'Eco dos disparos', exact: true }).uncheck();
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics!().audio.echoTaps)).toBe(0);
});

test('a shot enemy leaves a corpse and equipment instead of vanishing', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/?map=favela');
  await enter(page);
  await page.keyboard.press('Digit4');
  await page.keyboard.press('KeyV');
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics!().cameraFov)).toBeLessThan(25);
  await page.evaluate(() => {
    const state = window.__vanguardDiagnostics!();
    const target = state.targets[0];
    const dx = target.x - state.position.x;
    const dz = target.z - state.position.z;
    const pitch = Math.atan2(target.y + 1.26 - state.position.y, Math.hypot(dx, dz));
    const yaw = Math.atan2(-dx, -dz);
    const event = new MouseEvent('mousemove', { bubbles: true });
    Object.defineProperty(event, 'movementX', { value: (state.look.yaw - yaw) / (0.0021 * 0.32) });
    Object.defineProperty(event, 'movementY', { value: (state.look.pitch - pitch) / (0.0021 * 0.32) });
    window.dispatchEvent(event);
  });
  const frame = await page.evaluate(() => window.__vanguardDiagnostics!().frames);
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics!().frames)).toBeGreaterThan(frame + 1);
  await page.mouse.down(); await page.mouse.up();
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics!().corpses.count)).toBe(1);
  expect((await page.evaluate(() => window.__vanguardDiagnostics!())).corpses.equipmentCount).toBe(3);
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics!().corpses.bodies[0]?.fallen)).toBe(true);
  await page.keyboard.press('KeyV');
  await page.screenshot({ path: '.artifacts/fallen-enemy.png' });
  expect(errors).toEqual([]);
});

test('network death snapshots are deduplicated and expire independently of respawn', async ({ page }) => {
  await page.goto('/?map=arena&room=QA-CORPSE');
  await enter(page, 'online_pvp');
  await page.evaluate(({ version }) => {
    const channel = new BroadcastChannel(`vanguard/maps/v${version}/arena/QA-CORPSE`);
    const death = { id: 'remote-death-1', playerId: 'qa-victim', position: [-2, 0, 44], yaw: 0, weapon: 'parafal', team: 'favela', occurredAt: Date.now() - 60000, ageMs: 0 };
    const player = { id: 'qa-victim', callsign: 'OPONENTE', team: 'favela', deployed: true, mapId: 'arena', x: -2, y: 1.72, z: 44, yaw: 0, pitch: 0, weapon: 'parafal', hp: 0, maxHp: 100, armor: 0, isCrouching: false, isAds: false, kills: 0, deaths: 1, score: 0, colorHex: 0xeeb17a, death };
    const send = (payload: object) => channel.postMessage({ version, room: 'QA-CORPSE', mid: crypto.randomUUID(), senderId: 'qa-victim', payload });
    send({ type: 'player_state', sentAt: Date.now(), player });
    send({ type: 'kill_event', killerId: 'other-operator', killerCallsign: 'TESTE', victimId: 'qa-victim', victimCallsign: 'OPONENTE', weaponCode: 'G3', isHeadshot: false, distanceMeters: 10, death });
    setTimeout(() => {
      send({ type: 'player_state', sentAt: Date.now(), player: { ...player, x: 2, z: -51, hp: 100, death: undefined } });
      channel.close();
    }, 600);
  }, { version: PROTOCOL_VERSION });
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics!().corpses.count)).toBe(1);
  await page.waitForTimeout(1100);
  expect((await page.evaluate(() => window.__vanguardDiagnostics!())).corpses.equipmentCount).toBe(3);
  await page.screenshot({ path: '.artifacts/remote-body.png' });
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics!().corpses.count), { timeout: 25000 }).toBe(0);
});

test('offline audio render contains three decaying echoes, not just a UI flag', async ({ page }) => {
  await page.goto('/');
  const result = await page.evaluate(async () => {
    const load = new Function('path', 'return import(path)') as (path: string) => Promise<typeof import('../src/utils/echo')>;
    const { createEchoBus, ECHO_PRESETS } = await load('/src/utils/echo.ts');
    const context = new OfflineAudioContext(2, 48000, 48000);
    const bus = createEchoBus(context, context.destination, 'favela');
    const source = context.createBufferSource();
    const impulse = context.createBuffer(1, 1, 48000);
    impulse.getChannelData(0)[0] = 1;
    source.buffer = impulse;
    source.connect(bus.input);
    source.start();
    const buffer = await context.startRendering();
    const samples = buffer.getChannelData(0);
    const peak = (start: number, end: number) => {
      let maximum = 0;
      for (let i = Math.floor(start * 48000); i < Math.floor(end * 48000); i++) maximum = Math.max(maximum, Math.abs(samples[i]));
      return maximum;
    };
    const peaks = ECHO_PRESETS.favela.map(tap => peak(tap.delay - 0.005, tap.delay + 0.03));
    bus.dispose();
    return { beforeEcho: peak(0, 0.15), peaks };
  });
  expect(result.beforeEcho).toBe(0);
  result.peaks.forEach(peak => expect(peak).toBeGreaterThan(0.001));
  expect(result.peaks[0]).toBeGreaterThan(result.peaks[2]);
});