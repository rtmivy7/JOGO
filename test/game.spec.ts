import { expect, test, type Page } from '@playwright/test';
import { MAP_ID, WEAPON_ORDER, WEAPONS_CATALOG, canDamageTeam, type RemotePlayerState } from '../src/types/game';
import { getTeamSpawn, createMapRandom } from '../src/engine/mapConfig';
import { isValidEnvelope, PROTOCOL_VERSION } from '../src/utils/networkProtocol';
import { buildFavelaArena } from '../src/engine/favelaBuilder';
import { TEAM_SPAWNS } from '../src/engine/mapConfig';

async function lightGraphics(page: Page) {
  await page.getByText('PRONTO PARA JOGAR', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'CONFIGURAÇÕES', exact: true }).click();
  await page.getByRole('button', { name: 'MODO LEVE (PC FRACO/CELULAR)' }).click();
  await page.getByRole('button', { name: 'APLICAR GRÁFICOS E VOLTAR AO COMBATE' }).click();
}

test('teams, spawns and six-weapon catalog remain consistent', () => {
  expect(canDamageTeam('policia', 'favela')).toBe(true);
  expect(canDamageTeam('favela', 'policia')).toBe(true);
  expect(canDamageTeam('policia', 'policia')).toBe(false);
  expect(canDamageTeam('favela', 'favela')).toBe(false);
  expect(canDamageTeam(null, 'policia')).toBe(false);
  expect(getTeamSpawn('policia').z).toBeGreaterThan(0);
  expect(getTeamSpawn('favela').z).toBeLessThan(0);
  expect(WEAPON_ORDER).toHaveLength(6);
  expect(WEAPONS_CATALOG.parafal.magSize).toBe(20);
  expect(WEAPONS_CATALOG.parafal.slot).toBe(5);
  expect(WEAPONS_CATALOG.fal.slot).toBe(6);
  const a = createMapRandom();
  const b = createMapRandom();
  expect(Array.from({ length: 20 }, () => a())).toEqual(Array.from({ length: 20 }, () => b()));
});

test('the Rio map is deterministic and both teams can reach the supplies', () => {
  const previousDocument = globalThis.document;
  const context = new Proxy<Record<string, unknown>>({}, { get: (target, key: string) => target[key] ?? (() => {}) });
  Object.defineProperty(globalThis, 'document', {
    configurable: true, writable: true,
    value: { createElement: () => ({ width: 0, height: 0, getContext: () => context }) },
  });
  try {
    const first = buildFavelaArena();
    const second = buildFavelaArena();
    const layout = (arena: ReturnType<typeof buildFavelaArena>) => arena.colliders.map(({ minX, maxX, minZ, maxZ, height }) => [minX, maxX, minZ, maxZ, height]);
    expect(layout(first)).toEqual(layout(second));
    expect(first.supplyStations).toHaveLength(18);
    expect(first.arenaGroup.name).toBe('Morro do Sol');
    const clear = (x: number, z: number) => !first.colliders.some(wall => x > wall.minX - 0.55 && x < wall.maxX + 0.55 && z > wall.minZ - 0.55 && z < wall.maxZ + 0.55);
    Object.values(TEAM_SPAWNS).flat().forEach(spawn => expect(clear(spawn.x, spawn.z)).toBe(true));
    first.supplyStations.forEach(supply => {
      const { x, z } = supply.position;
      const approaches = [[x, z], [x + 1.5, z], [x - 1.5, z], [x, z + 1.5], [x, z - 1.5]];
      expect(approaches.some(([px, pz]) => clear(px, pz))).toBe(true);
    });
  } finally {
    Object.defineProperty(globalThis, 'document', { configurable: true, writable: true, value: previousDocument });
  }
});

test('network protocol accepts the new map and rejects incompatible or forged packets', () => {
  const player: RemotePlayerState = {
    id: 'test-peer', callsign: 'TEST', team: 'favela', deployed: true, mapId: MAP_ID,
    x: 0, y: 1.72, z: -51, yaw: Math.PI, pitch: 0, weapon: 'parafal',
    hp: 100, maxHp: 100, armor: 100, isCrouching: false, isAds: false,
    kills: 0, deaths: 0, score: 0, colorHex: 0xeeb17a, lastUpdated: Date.now(), pingMs: 0,
  };
  const message = { version: PROTOCOL_VERSION, room: 'TEST-ROOM', mid: 'test-1', senderId: player.id, payload: { type: 'player_state', player, sentAt: Date.now() } };
  expect(isValidEnvelope(message, 'TEST-ROOM')).toBe(true);
  expect(isValidEnvelope(message, 'OTHER-ROOM')).toBe(false);
  expect(isValidEnvelope({ ...message, version: 2 }, 'TEST-ROOM')).toBe(false);
  expect(isValidEnvelope({ ...message, senderId: 'spoofed' }, 'TEST-ROOM')).toBe(false);
  expect(isValidEnvelope({ ...message, payload: { ...message.payload, player: { ...player, weapon: 'unknown' } } }, 'TEST-ROOM')).toBe(false);
  expect(isValidEnvelope({ ...message, payload: { ...message.payload, player: { ...player, team: null } } }, 'TEST-ROOM')).toBe(false);
});

test('lobby requires a team; Parafal fires, reloads and changes teams', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await lightGraphics(page);
  await expect(page.getByRole('button', { name: 'SELECIONE UM TIME' })).toBeDisabled();
  await page.getByRole('combobox', { name: 'Modo de jogo' }).selectOption('range');
  await page.getByRole('button', { name: 'POLÍCIA Acesso sul' }).click();
  await page.getByRole('button', { name: 'ENTRAR NA OPERAÇÃO' }).click();
  await expect(page.locator('.deployment-lobby')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics?.().frames)).toBeGreaterThan(2);
  const snapshot = await page.evaluate(() => window.__vanguardDiagnostics!());
  expect(snapshot.team).toBe('policia');
  expect(snapshot.weapon).toBe('parafal');
  expect(snapshot.position.z).toBe(51);
  await page.keyboard.press('Digit1');
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics?.().weapon)).toBe('pistol');
  await page.keyboard.press('Digit5');
  await page.mouse.click(512, 360);
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics?.().mag)).toBeLessThan(20);
  await page.keyboard.press('KeyR');
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics?.().mag)).toBe(20);
  await page.keyboard.press('Tab');
  await page.getByRole('button', { name: 'POLÍCIA / TROCAR TIME' }).click();
  await expect(page.locator('.deployment-lobby')).toBeVisible();
  await page.getByRole('button', { name: 'FAVELA Acesso norte' }).click();
  await page.getByRole('button', { name: 'ENTRAR NA OPERAÇÃO' }).click();
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics?.().team)).toBe('favela');
  expect((await page.evaluate(() => window.__vanguardDiagnostics!())).position.z).toBe(-51);
  expect(errors).toEqual([]);
});

test('room peers exchange teams and same-team damage is ignored', async ({ page, context }) => {
  await page.goto('/?room=TEST-TEAM-SYNC');
  await lightGraphics(page);
  await page.getByRole('button', { name: 'POLÍCIA Acesso sul' }).click();
  await page.getByRole('button', { name: 'ENTRAR NA OPERAÇÃO' }).click();
  const guest = await context.newPage();
  await guest.goto('/?room=TEST-TEAM-SYNC');
  await lightGraphics(guest);
  await guest.getByRole('button', { name: 'FAVELA Acesso norte' }).click();
  await guest.getByRole('button', { name: 'ENTRAR NA OPERAÇÃO' }).click();
  await expect.poll(() => page.evaluate(() => window.__vanguardDiagnostics?.().remoteTeams)).toContain('favela');
  await expect.poll(() => guest.evaluate(() => window.__vanguardDiagnostics?.().remoteTeams)).toContain('policia');
  await page.keyboard.press('Tab');
  await guest.keyboard.press('Tab');
  const localId = await page.evaluate(() => window.__vanguardDiagnostics!().localPlayerId);
  // A valid peer advertises its team before sending a hit, just like a real connected player.
  await guest.evaluate(({ victim, mapId, version }) => {
    const channel = new BroadcastChannel(`vanguard/maps/v${version}/${mapId}/TEST-TEAM-SYNC`);
    const send = (payload: object) => channel.postMessage({ version, room: 'TEST-TEAM-SYNC', mid: crypto.randomUUID(), senderId: 'qa-friendly', payload });
    send({ type: 'player_state', sentAt: Date.now(), player: {
      id: 'qa-friendly', callsign: 'ALLY', team: 'policia', deployed: true, mapId,
      x: 0, y: 1.72, z: 40, yaw: 0, pitch: 0, weapon: 'parafal', hp: 100, maxHp: 100,
      armor: 100, isCrouching: false, isAds: false, kills: 0, deaths: 0, score: 0, colorHex: 0x70b9ed,
    }});
    setTimeout(() => { send({ type: 'damage_event', attackerId: 'qa-friendly', attackerCallsign: 'ALLY', attackerTeam: 'policia', victimId: victim, weapon: 'parafal', damage: 42, isHeadshot: false }); channel.close(); }, 200);
  }, { victim: localId, mapId: MAP_ID, version: PROTOCOL_VERSION });
  await page.waitForTimeout(600);
  expect((await page.evaluate(() => window.__vanguardDiagnostics!())).hp).toBe(100);
  await guest.close();
});