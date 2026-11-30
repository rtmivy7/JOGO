import { ArrowLeft, RotateCcw, ShieldOff } from 'lucide-react';
import { MAPS, type MapId } from '../types/game';
import './DeathScreen.css';

interface DeathScreenProps {
  reason: 'death' | 'timeout';
  killer: string | null;
  mapId: MapId;
  kills: number;
  score: number;
  onRestart: () => void;
  onMenu: () => void;
}

export function DeathScreen({ reason, killer, mapId, kills, score, onRestart, onMenu }: DeathScreenProps) {
  return (
    <div className="death-screen" role="dialog" aria-modal="true" aria-labelledby="death-title">
      <div className="death-content">
        <div className="death-eyebrow"><span /> VANGUARD / {MAPS[mapId].name.toUpperCase()}</div>
        <ShieldOff className="death-symbol" size={42} strokeWidth={1} aria-hidden="true" />
        <p className="death-status">{reason === 'death' ? 'SINAL DO OPERADOR PERDIDO' : 'OPERAÇÃO FINALIZADA'}</p>
        <h1 id="death-title">{reason === 'death' ? 'VOCÊ FOI ABATIDO' : 'TEMPO ESGOTADO'}</h1>
        <p className="death-description">{reason === 'death' ? (killer ? `Eliminado por ${killer}.` : 'Sua integridade vital chegou a zero.') : 'O tempo desta incursão terminou.'}<br />Escolha o próximo passo.</p>
        <div className="death-summary"><span><strong>{kills}</strong> ABATES</span><span><strong>{score.toLocaleString('pt-BR')}</strong> PONTOS</span></div>
        <div className="death-actions">
          <button className="death-restart" onClick={onRestart} autoFocus><RotateCcw size={17} /> REINICIAR</button>
          <button className="death-menu" onClick={onMenu}><ArrowLeft size={17} /> VOLTAR AO MENU INICIAL</button>
        </div>
        <p className="death-hint">Você só retorna ao combate ao escolher reiniciar.</p>
      </div>
    </div>
  );
}