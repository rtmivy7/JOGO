// src/gamepad.ts: lê controles Xbox e DualSense
const ZONA_MORTA = 0.15; // ignora a tremida do analógico
const SENS_MIRA = 2.5;   // sensibilidade da câmera

const zm = (v: number) => (Math.abs(v) < ZONA_MORTA ? 0 : v);

export type EstadoControle = {
  andarX: number; andarY: number;
  olharX: number; olharY: number;
  atirar: boolean; mirar: boolean; pular: boolean;
  agachar: boolean; recarregar: boolean; trocarArma: boolean;
  correr: boolean; pausar: boolean;
};

// devolve o estado do primeiro controle conectado (ou null)
export function lerControle(): EstadoControle | null {
  const gp = Array.from(navigator.getGamepads()).find((g) => g && g.connected);
  if (!gp) return null;
  const b = (i: number) => !!gp.buttons[i]?.pressed;
  return {
    andarX: zm(gp.axes[0]), andarY: zm(gp.axes[1]),        // analógico esquerdo
    olharX: zm(gp.axes[2]) * SENS_MIRA,                     // analógico direito
    olharY: zm(gp.axes[3]) * SENS_MIRA,
    atirar: (gp.buttons[7]?.value ?? 0) > 0.3,              // R2 / RT
    mirar: b(6),        // L2 / LT
    pular: b(0),        // X (Cross) / A
    agachar: b(1),      // Bolinha / B
    recarregar: b(2),   // Quadrado / X
    trocarArma: b(3),   // Triângulo / Y
    correr: b(10),      // L3
    pausar: b(9),       // Options / Menu
  };
}

// vibração ao atirar ou levar dano
export function vibrar(ms = 80, forca = 0.6) {
  const gp = Array.from(navigator.getGamepads()).find((g) => g && g.connected) as any;
  gp?.vibrationActuator?.playEffect?.("dual-rumble", {
    duration: ms, strongMagnitude: forca, weakMagnitude: forca,
  });
}
