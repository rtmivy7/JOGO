// ===== SUPORTE A CONTROLE (Xbox e DualSense) =====
const ZONA_MORTA = 0.15; // ignora a tremida do analógico
const SENS_MIRA = 2.5;   // sensibilidade da câmera

// zera valores pequenos do analógico
function zm(v){ return Math.abs(v) < ZONA_MORTA ? 0 : v; }

// lê o primeiro controle conectado
function lerControle(){
  const gp = [...navigator.getGamepads()].find(g => g && g.connected);
  if(!gp) return null;
  const b = i => gp.buttons[i] && gp.buttons[i].pressed;
  return {
    andarX: zm(gp.axes[0]), andarY: zm(gp.axes[1]),          // analógico esquerdo
    olharX: zm(gp.axes[2]) * SENS_MIRA,                       // analógico direito
    olharY: zm(gp.axes[3]) * SENS_MIRA,
    atirar: gp.buttons[7] && gp.buttons[7].value > 0.3,       // RT / R2
    mirar: b(6),        // LT / L2
    pular: b(0),        // A / X (Cross)
    agachar: b(1),      // B / Bolinha
    recarregar: b(2),   // X / Quadrado
    trocarArma: b(3),   // Y / Triângulo
    correr: b(10),      // clique no analógico esquerdo
    pausar: b(9),       // Menu / Options
    gp
  };
}

// vibração ao atirar ou levar dano
function vibrar(ms = 80, forca = 0.6){
  const c = lerControle();
  if(c && c.gp.vibrationActuator){
    c.gp.vibrationActuator.playEffect('dual-rumble',
      { duration: ms, strongMagnitude: forca, weakMagnitude: forca });
  }
}

window.addEventListener('gamepadconnected', e => console.log('Controle conectado:', e.gamepad.id));
