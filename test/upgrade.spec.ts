import { expect, test, type Page } from '@playwright/test';
import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { getGroundHeight, getSpawnOnMap } from '../src/engine/mapConfig';
import { WEAPON_ORDER, WEAPONS_CATALOG } from '../src/types/game';
import { createWeaponViewmodel } from '../src/engine/weaponModels';
import { SHOT_SAMPLE_URLS, WEAPON_AUDIO, distanceVolume } from '../src/utils/weaponAudio';
import { EMBEDDED_SHOTS } from '../src/audio/recordings';
import { PROTOCOL_VERSION } from '../src/utils/networkProtocol';

async function setLightGraphics(page: Page) {
  await page.getByText('PRONTO PARA JOGAR', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'CONFIGURAÇÕES', exact: true }).click();
  await page.getByRole('button', { name: 'MODO LEVE (PC FRACO/CELULAR)' }).click();
  await page.getByRole('button', { name: 'APLICAR GRÁFICOS E VOLTAR AO COMBATE' }).click();
}

async function lethalOnlineHit(page: Page) {
  const state = await page.evaluate(() => window.__vanguardDiagnostics!());
  const room = new URL(page.url()).searchParams.get('room')!;
  await page.evaluate(({ victim, mapId, version, roomCode }) => {
    const channel = new BroadcastChannel(`vanguard/maps/v${version}/${mapId}/${roomCode}`);
    const send = (payload: object) => channel.postMessage({ version, room: roomCode, mid: crypto.randomUUID(), senderId: 'qa-enemy', payload });
    send({ type: 'player_state', sentAt: Date.now(), player: {
      id: 'qa-enemy', callsign: 'OPONENTE', team: 'favela', deployed: true, mapId,
      x: 0, y: 10, z: 25, yaw: 0, pitch: 0, weapon: 'sniper', hp: 100, maxHp: 100,
      armor: 100, isCrouching: false, isAds: false, kills: 0, deaths: 0, score: 0, colorHex: 0xeeb17a,
    }});
    setTimeout(() => {
      send({ type: 'damage_event', attackerId: 'qa-enemy', attackerCallsign: 'OPONENTE', attackerTeam: 'favela', victimId: victim, weapon: 'sniper', damage: 325, isHeadshot: true });
      channel.close();
    }, 250);
  }, { victim: state.localPlayerId, mapId: state.mapId, version: PROTOCOL_VERSION, roomCode: room });
}

test('terrain rises on the hill and original arena stays flat', () => {
  expect(getGroundHeight('arena', 0, -60)).toBe(0);
  expect(getGroundHeight('arena', 0, 60)).toBe(0);
  expect(getGroundHeight('favela', 0, -60) - getGroundHeight('favela', 0, 60)).toBeGreaterThan(25);
  for (const map of ['arena', 'favela'] as const) for (const team of ['policia', 'favela'] as const) {
    const spawn = getSpawnOnMap(map, team);
    expect(spawn.y).toBeCloseTo(getGroundHeight(map, spawn.x, spawn.z) + 1.72, 5);
  }
});

test('guns have black surfaces and slot 6 is named G3', () => {
  expect(WEAPONS_CATALOG.fal.code).toBe('G3');
  for (const id of WEAPON_ORDER) {
    const rig = createWeaponViewmodel(id);
    rig.root.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      let parent: THREE.Object3D | null = object;
      while (parent) { if (parent === rig.muzzleFlashGroup) return; parent = parent.parent; }
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        if (material.transparent || !('color' in material)) continue;
        const color = (material as THREE.MeshStandardMaterial).color;
        expect(Math.max(color.r, color.g, color.b), id).toBeLessThan(0.011);
        expect(color.r).toBeCloseTo(color.g, 6);
        expect(color.g).toBeCloseTo(color.b, 6);
      }
    });
  }
});

test('all weapons use locally bundled recorded PCM audio', () => {
  for (const data of Object.values(EMBEDDED_SHOTS)) {
    const buffer = Buffer.from(data, 'base64');
    expect(buffer.toString('ascii', 0, 4)).toBe('RIFF');
    expect(buffer.toString('ascii', 8, 12)).toBe('WAVE');
    expect(buffer.length).toBeGreaterThan(40000);
  }
  WEAPON_ORDER.forEach(id => expect(SHOT_SAMPLE_URLS[WEAPON_AUDIO[id].sample]).toBeTruthy());
  expect(distanceVolume(70)).toBeLessThan(distanceVolume(10));
  expect(readFileSync('public/audio/CREDITS.txt', 'utf8')).toContain('Vincent Sevedge');
});

test('maps switch from lobby and the player follows the hillside', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/?map=favela');
  await page.getByText('PRONTO PARA JOGAR', { exact: true }).waitFor();
  expect((await page.evaluate(() => window.__vanguardDiagnostics!())).graphicsPreset).toBe('high');
  await setLightGraphics(page);
  await page.getByRole('button', { name: 'ARENA ORIGINAL', exact: true }).click();
  await page.getByText('PRONTO PARA JOGAR', { exact: true }).waitFor();
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics?.().mapId)).toBe('arena');
  await page.getByRole('button', { name: 'FAVELA EM COLINA', exact: true }).click();
  await page.getByText('PRONTO PARA JOGAR', { exact: true }).waitFor();
  await page.getByRole('combobox', { name: 'Modo de jogo' }).selectOption('range');
  await page.getByRole('button', { name: 'POLÍCIA Acesso sul' }).click();
  await page.getByRole('button', { name: 'ENTRAR NA OPERAÇÃO' }).click();
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics?.().frames)).toBeGreaterThan(2);
  const start = await page.evaluate(() => window.__vanguardDiagnostics!());
  await page.keyboard.down('KeyW');
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics!().position.z)).toBeLessThan(start.position.z - 5);
  await page.keyboard.up('KeyW');
  const after = await page.evaluate(() => window.__vanguardDiagnostics!());
  expect(after.position.y).toBeGreaterThan(start.position.y + 0.3);
  expect(after.position.y - after.groundHeight).toBeCloseTo(1.72, 2);
  await page.mouse.click(512, 360);
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics!().audio.lastPlayback)).toBe('recorded');
  expect(after.audio.loadedSamples).toHaveLength(Object.keys(SHOT_SAMPLE_URLS).length);
  await page.keyboard.press('Tab');
  await page.getByRole('button', { name: 'MAPAS / MENU INICIAL', exact: true }).click();
  await page.getByRole('button', { name: 'ARENA ORIGINAL', exact: true }).click();
  await page.getByText('PRONTO PARA JOGAR', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'ENTRAR NA OPERAÇÃO' }).click();
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics!().groundHeight)).toBe(0);
  expect((await page.evaluate(() => window.__vanguardDiagnostics!())).position.y).toBeCloseTo(1.72, 2);
  expect(new URL(page.url()).searchParams.get('map')).toBe('arena');
  expect(errors).toEqual([]);
});

test('death waits for an explicit restart or a return to the initial menu', async ({ page }) => {
  await page.goto('/?room=QA-DEATH&map=favela');
  await setLightGraphics(page);
  await page.getByRole('button', { name: 'POLÍCIA Acesso sul' }).click();
  await page.getByRole('button', { name: 'ENTRAR NA OPERAÇÃO' }).click();
  await lethalOnlineHit(page);
  await expect(page.getByRole('heading', { name: 'VOCÊ FOI ABATIDO' })).toBeVisible();
  await page.screenshot({ path: '.artifacts/death-screen.png' });
  await page.waitForTimeout(2500);
  expect((await page.evaluate(() => window.__vanguardDiagnostics!())).hp).toBe(0);
  expect((await page.evaluate(() => window.__vanguardDiagnostics!())).gameOver).toBe(true);
  await page.getByRole('button', { name: 'REINICIAR', exact: true }).click();
  await expect(page.locator('.death-screen')).toHaveCount(0);
  expect((await page.evaluate(() => window.__vanguardDiagnostics!())).hp).toBe(100);
  await expect(page.getByTestId('player-health')).toContainText('100');
  await lethalOnlineHit(page);
  await expect(page.locator('.death-screen')).toBeVisible();
  await page.getByRole('button', { name: 'VOLTAR AO MENU INICIAL', exact: true }).click();
  await expect(page.locator('.deployment-lobby')).toBeVisible();
  expect((await page.evaluate(() => window.__vanguardDiagnostics!())).deployed).toBe(false);
});