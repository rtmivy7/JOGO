import { expect, test } from '@playwright/test';
import * as THREE from 'three';
import { createFalModel } from '../src/engine/falModel';
import { createParafalModel } from '../src/engine/parafalModel';
import { createWeaponViewmodel } from '../src/engine/weaponModels';
import { WEAPON_ORDER, WEAPONS_CATALOG, type NetworkPacket } from '../src/types/game';
import { isValidEnvelope, PROTOCOL_VERSION } from '../src/utils/networkProtocol';

test('G3 has its own fixed-stock model and does not replace the Parafal', () => {
  const fal = createFalModel();
  const parafal = createParafalModel();
  expect(fal.root.name).toBe('G3');
  expect(fal.root.getObjectByName('fixed-stock')).toBeInstanceOf(THREE.Mesh);
  expect(fal.root.getObjectByName('long-handguard')).toBeInstanceOf(THREE.Mesh);
  expect(fal.magazine.getObjectByName('straight-magazine')).toBeInstanceOf(THREE.Mesh);
  expect(parafal.root.name).toBe('Parafal');
  expect(parafal.root.getObjectByName('fixed-stock')).toBeUndefined();
  expect(createWeaponViewmodel('fal').root.name).toBe('G3');
  expect(WEAPON_ORDER[4]).toBe('parafal');
  expect(WEAPON_ORDER[5]).toBe('fal');
  expect(WEAPONS_CATALOG.fal.magSize).toBe(20);
  expect(fal.muzzlePoint.position.z).toBeLessThan(-0.7);
  const bounds = new THREE.Box3().setFromObject(fal.root);
  expect(bounds.isEmpty()).toBe(false);
  for (const model of [fal, parafal]) {
    model.root.traverse(object => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        (Array.isArray(object.material) ? object.material : [object.material]).forEach(material => material.dispose());
      }
    });
  }
});

test('online validation accepts G3 shots and damage', () => {
  const packets: NetworkPacket[] = [
    { type: 'shot_fired', shooterId: 'fal-player', shooterCallsign: 'G3-TEST', weapon: 'fal', origin: [0, 1.72, 40], target: [0, 1.72, 20], color: WEAPONS_CATALOG.fal.tracerColor },
    { type: 'damage_event', attackerId: 'fal-player', attackerCallsign: 'G3-TEST', attackerTeam: 'policia', victimId: 'other-player', weapon: 'fal', damage: WEAPONS_CATALOG.fal.damage, isHeadshot: false },
  ];
  for (const payload of packets) {
    expect(isValidEnvelope({ version: PROTOCOL_VERSION, room: 'G3-ROOM', mid: `fal-${payload.type}`, senderId: 'fal-player', payload }, 'G3-ROOM')).toBe(true);
  }
});

test('G3 can be chosen in the lobby, fired, aimed, reloaded and selected with key 6', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.getByText('PRONTO PARA JOGAR', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'CONFIGURAÇÕES', exact: true }).click();
  await page.getByRole('button', { name: 'MODO LEVE (PC FRACO/CELULAR)' }).click();
  await page.getByRole('button', { name: 'APLICAR GRÁFICOS E VOLTAR AO COMBATE' }).click();
  await page.getByRole('button', { name: 'Próxima arma' }).click();
  await expect(page.getByRole('img', { name: 'Modelo 3D: G3 com coronha fixa e carregador reto' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics?.().weapon)).toBe('fal');
  await page.screenshot({ path: '.artifacts/fal-lobby.png' });
  await page.getByRole('combobox', { name: 'Modo de jogo' }).selectOption('range');
  await page.getByRole('button', { name: 'POLÍCIA Acesso sul' }).click();
  await page.getByRole('button', { name: 'ENTRAR NA OPERAÇÃO' }).click();
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics?.().frames)).toBeGreaterThan(2);
  await page.keyboard.press('Digit5');
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics?.().weapon)).toBe('parafal');
  await page.keyboard.press('Digit6');
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics?.().weapon)).toBe('fal');
  await page.keyboard.press('KeyV');
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics?.().isAds)).toBe(true);
  await expect(page.getByText('MIRA ÓPTICA (ADS)', { exact: true })).toBeVisible();
  await page.keyboard.press('KeyV');
  await page.mouse.click(512, 360);
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics?.().mag)).toBeLessThan(20);
  await page.keyboard.press('KeyR');
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics?.().mag)).toBe(20);
  await page.screenshot({ path: '.artifacts/fal-game.png' });
  expect(errors).toEqual([]);
});