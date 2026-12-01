// Controle (PlayStation / Xbox) nos MENUS: lobby, arsenal, configurações e tela de morte.
// Direcional ou analógico esquerdo: anda entre os botões
// X (PlayStation) / A (Xbox): aperta o botão escolhido
// Bolinha / B: volta (igual à tecla Esc)
// Esquerda/direita em listas e barras deslizantes: muda o valor
// Analógico direito: rola a tela

const SELETOR = [
  'button:not([disabled])', 'a[href]', 'select:not([disabled])', 'input:not([disabled]):not([type="hidden"])',
  'textarea:not([disabled])', '[role="button"]', '[role="tab"]', '[tabindex]:not([tabindex="-1"])',
].join(',');

type Direcao = 'cima' | 'baixo' | 'esq' | 'dir';

function visivel(el: HTMLElement): boolean {
  const r = el.getBoundingClientRect();
  if (r.width < 4 || r.height < 4) return false;
  const st = getComputedStyle(el);
  if (st.visibility === 'hidden' || st.display === 'none' || Number(st.opacity) === 0) return false;
  return r.right > 0 && r.left < innerWidth;   // pode estar abaixo da tela: o painel rola até ele
}

// só considera a "camada" de cima (diálogo ou painel por cima da tela), para não "fugir" do menu
function area(): ParentNode {
  const dialogos = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"], [aria-modal="true"]')).filter(visivel);
  if (dialogos.length) return dialogos[dialogos.length - 1];
  // o que está no meio da tela? sobe até achar um painel fixo que cobre a tela toda (ex.: menu de opções)
  let el = document.elementFromPoint(innerWidth / 2, innerHeight / 2) as HTMLElement | null;
  let camada: HTMLElement | null = null;
  while (el && el !== document.body) {
    const st = getComputedStyle(el);
    if (st.position === 'fixed') {
      const r = el.getBoundingClientRect();
      if (r.width >= innerWidth * 0.8 && r.height >= innerHeight * 0.8) camada = el;
    }
    el = el.parentElement;
  }
  if (camada && camada.querySelector(SELETOR)) return camada;
  return document;
}

function candidatos(): HTMLElement[] {
  return Array.from(area().querySelectorAll<HTMLElement>(SELETOR)).filter(visivel);
}

function centro(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

// escolhe o botão mais próximo na direção pedida
function proximo(atual: HTMLElement, dir: Direcao): HTMLElement | null {
  const a = centro(atual);
  let melhor: HTMLElement | null = null, nota = Infinity;
  for (const el of candidatos()) {
    if (el === atual) continue;
    const c = centro(el);
    const dx = c.x - a.x, dy = c.y - a.y;
    let frente: number, lado: number;
    if (dir === 'dir') { frente = dx; lado = dy; }
    else if (dir === 'esq') { frente = -dx; lado = dy; }
    else if (dir === 'baixo') { frente = dy; lado = dx; }
    else { frente = -dy; lado = dx; }
    if (frente <= 4) continue;
    if (Math.abs(lado) > frente * 1.8) continue;     // só o que está "na frente" (cone de ~60°)
    const n = frente + Math.abs(lado) * 2.2;
    if (n < nota) { nota = n; melhor = el; }
  }
  return melhor;
}

// muda o valor de <select> e de barras deslizantes de um jeito que o React percebe
function mudarValor(el: HTMLElement, passo: number): boolean {
  if (el instanceof HTMLSelectElement) {
    const i = Math.max(0, Math.min(el.options.length - 1, el.selectedIndex + passo));
    if (i === el.selectedIndex) return true;
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
    setter?.call(el, el.options[i].value);
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }
  if (el instanceof HTMLInputElement && el.type === 'range') {
    const min = Number(el.min || 0), max = Number(el.max || 100), st = Number(el.step) || (max - min) / 20;
    const v = Math.max(min, Math.min(max, Number(el.value) + passo * st));
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(el, String(v));
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }
  return false;
}

export function iniciarMenuControle(menuAtivo: () => boolean): () => void {
  // contorno laranja no item escolhido + legenda dos botões
  const estilo = document.createElement('style');
  estilo.textContent = `.pad-foco{outline:3px solid #ffb300 !important;outline-offset:3px !important;box-shadow:0 0 0 7px rgba(255,179,0,.28) !important}
.pad-legenda{position:fixed;right:16px;bottom:16px;z-index:99999;background:rgba(10,12,16,.82);color:#fff;border:1px solid rgba(255,179,0,.6);
border-radius:8px;padding:8px 12px;font:600 12px/1.4 system-ui,sans-serif;letter-spacing:.3px;pointer-events:none}
.pad-legenda b{color:#ffb300}`;
  document.head.appendChild(estilo);
  const legenda = document.createElement('div');
  legenda.className = 'pad-legenda';
  legenda.innerHTML = '🎮 <b>Direcional</b> mover · <b>✕ / A</b> escolher · <b>◯ / B</b> voltar · <b>◀ ▶</b> ajustar';
  legenda.style.display = 'none';
  document.body.appendChild(legenda);

  let foco: HTMLElement | null = null;
  let antes: boolean[] = [];
  let dirAntes: Direcao | null = null, repetirEm = 0;
  let raf = 0;

  const marcar = (el: HTMLElement | null) => {
    foco?.classList.remove('pad-foco');
    foco = el;
    if (!el) return;
    el.classList.add('pad-foco');
    try { el.focus({ preventScroll: true }); } catch { /* alguns elementos não recebem foco */ }
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  const laco = (agora: number) => {
    raf = requestAnimationFrame(laco);
    let gp: Gamepad | null = null;
    for (const g of Array.from(navigator.getGamepads ? navigator.getGamepads() : [])) if (g && g.connected) { gp = g; break; }
    const ativo = !!gp && menuAtivo();
    legenda.style.display = ativo ? 'block' : 'none';
    if (!gp || !ativo) {
      if (foco) { foco.classList.remove('pad-foco'); foco = null; }
      antes = gp ? gp.buttons.map((b) => b.pressed) : [];
      dirAntes = null;
      return;
    }
    const agoraBt = gp.buttons.map((b) => b.pressed);
    const anterior = antes;
    const apertou = (i: number) => !!agoraBt[i] && !anterior[i];
    antes = agoraBt;

    // item escolhido sumiu (trocou de tela)? escolhe o primeiro da tela
    if (!foco || !document.contains(foco) || !visivel(foco) || !area().contains(foco)) {
      const lista = candidatos();
      const principal = lista.find((el) => el.tagName === 'BUTTON' && /selecion|jogar|entrar|implantar|continuar|renascer|voltar|iniciar/i.test(el.textContent || ''));
      marcar(principal || lista[0] || null);
    }

    // direção: direcional (12-15) ou analógico esquerdo
    const ax = gp.axes[0] ?? 0, ay = gp.axes[1] ?? 0;
    let dir: Direcao | null = null;
    if (gp.buttons[12]?.pressed || ay < -0.6) dir = 'cima';
    else if (gp.buttons[13]?.pressed || ay > 0.6) dir = 'baixo';
    else if (gp.buttons[14]?.pressed || ax < -0.6) dir = 'esq';
    else if (gp.buttons[15]?.pressed || ax > 0.6) dir = 'dir';
    let mover = false;
    if (dir && dir !== dirAntes) { mover = true; repetirEm = agora + 380; }
    else if (dir && agora >= repetirEm) { mover = true; repetirEm = agora + 140; }   // segurando: repete
    dirAntes = dir;

    if (mover && dir && foco) {
      const ajustou = (dir === 'esq' || dir === 'dir') && mudarValor(foco, dir === 'dir' ? 1 : -1);
      if (!ajustou) { const n = proximo(foco, dir); if (n) marcar(n); }
    }

    // analógico direito rola a tela ou o painel
    const rolar = gp.axes[3] ?? 0;
    if (Math.abs(rolar) > 0.25) {
      let alvo: HTMLElement | null = foco;
      while (alvo && !(alvo.scrollHeight > alvo.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(alvo).overflowY))) alvo = alvo.parentElement;
      (alvo || document.scrollingElement || document.documentElement).scrollBy(0, rolar * 18);
    }

    if (apertou(0) && foco) {                                // ✕ / A
      if (foco instanceof HTMLInputElement && (foco.type === 'text' || foco.type === 'search')) foco.focus();
      else foco.click();
    }
    if (apertou(1)) {                                        // ◯ / B = fechar o painel (ou Esc)
      const a = area();
      const fechar = a !== document
        ? Array.from(a.querySelectorAll<HTMLElement>('button')).filter(visivel)
            .find((b) => /fechar|voltar|close/i.test((b.getAttribute('aria-label') || '') + ' ' + (b.textContent || '')))
        : undefined;
      if (fechar) { fechar.click(); return; }
      const esc = { key: 'Escape', code: 'Escape', bubbles: true };
      document.dispatchEvent(new KeyboardEvent('keydown', esc));   // no documento (campos de texto ignoram o Esc)
      document.dispatchEvent(new KeyboardEvent('keyup', esc));
    }
  };
  raf = requestAnimationFrame(laco);

  return () => {
    cancelAnimationFrame(raf);
    foco?.classList.remove('pad-foco');
    estilo.remove();
    legenda.remove();
  };
}
