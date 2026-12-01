// Suporte a controle (DualSense e Xbox) pela Gamepad API do navegador.
// Os dois controles usam o mesmo mapeamento "standard", então um código serve para ambos.
 
const ZONA_MORTA = 0.18; // ignora a tremida do analógico parado
 
export type PadFrame = {
  connected: boolean;
  moveX: number;            // analógico esquerdo: direita (+) / esquerda (-)
  moveY: number;            // analógico esquerdo: frente (+) / trás (-)
  lookX: number;            // analógico direito: direita (+) / esquerda (-)
  lookY: number;            // analógico direito: baixo (+) / cima (-)
  fireHeld: boolean;        // R2 / RT
  adsHeld: boolean;         // L2 / LT
  sprintHeld: boolean;      // clique no analógico esquerdo (L3)
  jumpPressed: boolean;     // X (Cross) / A
  crouchPressed: boolean;   // Bolinha / B
  reloadPressed: boolean;   // Quadrado / X
  inspectPressed: boolean;  // Triângulo / Y
  prevWeaponPressed: boolean; // L1 / LB
  nextWeaponPressed: boolean; // R1 / RB
  menuPressed: boolean;     // Options / Menu
};
 
// aplica zona morta circular e deixa o centro do analógico mais suave
function stick(x: number, y: number): [number, number] {
  const mag = Math.hypot(x, y);
  if (mag < ZONA_MORTA) return [0, 0];
  const scaled = Math.min(1, (mag - ZONA_MORTA) / (1 - ZONA_MORTA));
  const curve = scaled * scaled; // curva suave para mira precisa
  return [(x / mag) * curve, (y / mag) * curve];
}
 
function firstPad(): Gamepad | null {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return null;
  for (const g of Array.from(navigator.getGamepads())) {
    if (g && g.connected) return g;
  }
  return null;
}
 
// cria o leitor: chame read() uma vez por quadro
export function createGamepadReader() {
  let prev: boolean[] = [];
 
  const read = (): PadFrame => {
    const gp = firstPad();
    const vazio: PadFrame = {
      connected: false, moveX: 0, moveY: 0, lookX: 0, lookY: 0,
      fireHeld: false, adsHeld: false, sprintHeld: false,
      jumpPressed: false, crouchPressed: false, reloadPressed: false,
      inspectPressed: false, prevWeaponPressed: false, nextWeaponPressed: false,
      menuPressed: false,
    };
    if (!gp) { prev = []; return vazio; }
 
    const now = gp.buttons.map((b) => b.pressed);
    const held = (i: number) => !!now[i];
    const pressed = (i: number) => !!now[i] && !prev[i]; // só no instante do aperto
 
    const [mx, my] = stick(gp.axes[0] ?? 0, gp.axes[1] ?? 0);
    const [lx, ly] = stick(gp.axes[2] ?? 0, gp.axes[3] ?? 0);
 
    const frame: PadFrame = {
      connected: true,
      moveX: mx,
      moveY: -my, // analógico para cima vale negativo, então invertemos
      lookX: lx,
      lookY: ly,
      fireHeld: (gp.buttons[7]?.value ?? 0) > 0.35,
      adsHeld: (gp.buttons[6]?.value ?? 0) > 0.35,
      sprintHeld: held(10),
      jumpPressed: pressed(0),
      crouchPressed: pressed(1),
      reloadPressed: pressed(2),
      inspectPressed: pressed(3),
      prevWeaponPressed: pressed(4),
      nextWeaponPressed: pressed(5),
      menuPressed: pressed(9),
    };
    prev = now;
    return frame;
  };
 
  return { read };
}
 
// vibração curta (ao atirar ou levar dano). Ignora se o controle não suporta.
export function rumble(ms = 60, forca = 0.5) {
  const gp = firstPad() as (Gamepad & { vibrationActuator?: { playEffect?: (t: string, p: object) => Promise<unknown> } }) | null;
  gp?.vibrationActuator?.playEffect?.('dual-rumble', {
    duration: ms, strongMagnitude: forca, weakMagnitude: forca,
  })?.catch?.(() => {});
}

