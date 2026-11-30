import { useState } from 'react';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Crosshair, Link2, MapPin, Mountain, Settings2, Shield, Volume2, VolumeX, X } from 'lucide-react';
import { MAPS, TEAMS, WEAPON_ORDER, WEAPONS_CATALOG, type GameModeId, type MapId, type TeamId, type WeaponId } from '../types/game';
import type { NetworkStatus } from '../utils/networkManager';
import { WeaponPreview } from './WeaponPreview';
import './DeploymentLobby.css';

interface DeploymentLobbyProps {
  mapId: MapId;
  onMap: (mapId: MapId) => void;
  initialTeam: TeamId | null;
  callsign: string;
  weapon: WeaponId;
  gameMode: GameModeId;
  roomId: string;
  networkStatus: NetworkStatus;
  ready: boolean;
  engineError: string | null;
  muted: boolean;
  onDeploy: (team: TeamId, name: string) => void;
  onWeapon: (weapon: WeaponId) => void;
  onMode: (mode: GameModeId) => void;
  onSettings: (tab: 'arsenal' | 'online' | 'graphics') => void;
  onCopyLink: () => Promise<boolean>;
  onMute: () => void;
}

export function DeploymentLobby(props: DeploymentLobbyProps) {
  const [team, setTeam] = useState<TeamId | null>(props.initialTeam);
  const [name, setName] = useState('');
  const [copied, setCopied] = useState(false);
  const [help, setHelp] = useState(false);
  const weapon = WEAPONS_CATALOG[props.weapon];
  const map = MAPS[props.mapId];
  const cycleWeapon = (direction: number) => {
    const index = WEAPON_ORDER.indexOf(props.weapon);
    props.onWeapon(WEAPON_ORDER[(index + direction + WEAPON_ORDER.length) % WEAPON_ORDER.length]);
  };
  const connected = props.networkStatus === 'connected_peer' || props.networkStatus === 'connected_host';

  return (
    <main className="deployment-lobby">
      <div key={props.mapId} className="lobby-scene" style={{ backgroundImage: `url('${map.image}')` }} aria-hidden="true" />
      <div className="lobby-shade" aria-hidden="true" />
      <header className="lobby-header">
        <a className="lobby-wordmark" href="#" onClick={event => event.preventDefault()} aria-label="Vanguard, início">
          <svg width="29" height="31" viewBox="0 0 29 31" fill="none" aria-hidden="true"><path d="M2 4L14.5 26L27 4H19L14.5 13L10 4H2Z" stroke="currentColor" strokeWidth="2" /><path d="M8 3L14.5 15L21 3" stroke="currentColor" strokeWidth="2" /></svg>
          VANGUARD<span className="wordmark-divider" /><span className="wordmark-edition">EDIÇÃO RIO</span>
        </a>
        <nav className="lobby-nav" aria-label="Menu principal">
          <button className="active" aria-current="page">JOGAR</button>
          <button onClick={() => props.onSettings('arsenal')}>ARSENAL</button>
          <button onClick={() => props.onSettings('graphics')}>CONFIGURAÇÕES</button>
        </nav>
        <button className="lobby-icon-button lobby-sound" onClick={props.onMute} aria-label={props.muted ? 'Ativar som' : 'Silenciar som'}>{props.muted ? <VolumeX size={19} /> : <Volume2 size={19} />}</button>
      </header>

      <div className="lobby-main">
        <section className="deployment-content" aria-labelledby="lobby-title">
          <div className="lobby-eyebrow"><span /> NOVO CENÁRIO <span className="eyebrow-slash">/</span> COMBATE EM EQUIPES</div>
          <h1 id="lobby-title">VANGUARD<span>{map.name.toUpperCase()}</span></h1>
          <p className="lobby-intro">{props.mapId === 'favela' ? 'Do pé do morro às lajes. Encontre seu caminho.' : 'De volta à arena. Prepare sua próxima incursão.'}<br />Escolha o mapa, seu time e entre na operação.</p>

          <div className="lobby-map-picker" role="group" aria-label="Escolha o mapa">
            {(['arena', 'favela'] as MapId[]).map(id => <button key={id} onClick={() => props.onMap(id)} className={props.mapId === id ? 'selected' : ''} aria-pressed={props.mapId === id}>
              {id === 'arena' ? <Crosshair size={15} /> : <Mountain size={15} />}<span>{id === 'arena' ? 'ARENA ORIGINAL' : 'FAVELA EM COLINA'}</span>{props.mapId === id && <Check size={13} />}
            </button>)}
          </div>

          <div className="team-label"><span>01</span><h2>ESCOLHA SEU TIME</h2><span className="team-rule" /></div>
          <div className="team-options" role="group" aria-label="Escolha seu time">
            {(['policia', 'favela'] as TeamId[]).map(id => {
              const Icon = id === 'policia' ? Shield : Mountain;
              return <button key={id} className={`team-option ${id} ${team === id ? 'selected' : ''}`} aria-pressed={team === id} onClick={() => setTeam(id)}>
                <Icon className="team-emblem" strokeWidth={1.2} size={36} />
                <span className="team-copy"><strong>{TEAMS[id].name.toUpperCase()}</strong><small>{TEAMS[id].base}</small></span>
                <span className="team-radio">{team === id && <Check size={11} />}</span>
              </button>;
            })}
          </div>
          <p className="team-fairness">Mesmo arsenal. Dois lados. Fogo amigo desativado.</p>

          <div className="lobby-setup">
            <label>SEU NOME<input aria-label="Seu nome de jogador" value={name} onChange={event => setName(event.target.value.slice(0, 14))} maxLength={14} placeholder={props.callsign} spellCheck={false} /></label>
            <label>MODO DE JOGO<select aria-label="Modo de jogo" value={props.gameMode} onChange={event => props.onMode(event.target.value as GameModeId)}>
              <option value="survival">Treino com bots</option><option value="online_pvp">Online por equipes</option><option value="blitz">Contra o relógio</option><option value="range">Estande de tiro</option>
            </select></label>
          </div>

          <button className="deploy-button" disabled={!team || !props.ready || !!props.engineError} onClick={() => team && props.onDeploy(team, name || props.callsign)}>
            <Crosshair size={20} />
            <span>{props.engineError ? 'WEBGL INDISPONÍVEL' : !props.ready ? 'PREPARANDO CENÁRIO...' : team ? 'ENTRAR NA OPERAÇÃO' : 'SELECIONE UM TIME'}</span><ArrowRight size={21} />
          </button>
          <div className="lobby-under-cta">
            <span><span className={`ready-dot ${props.ready ? 'ready' : ''}`} />{props.ready ? 'PRONTO PARA JOGAR' : 'CARREGANDO MAPA'}</span>
            <button onClick={() => setHelp(true)}>Como jogar <span>?</span></button>
          </div>
          {props.engineError && <p className="lobby-error" role="alert">{props.engineError}</p>}
        </section>

        <aside className="lobby-location" aria-label="Cenário da operação">
          <MapPin size={15} /><span>{map.location}</span>
          <h2>{props.mapId === 'favela' ? <>Do morro<br />ao horizonte.</> : <>A arena.<br />A sua estratégia.</>}</h2>
          <p>{map.name} <span>/</span> {map.label}</p>
        </aside>
      </div>

      <footer className="lobby-footer">
        <div className="loadout-section">
          <div className="loadout-heading"><span>02</span><div><small>ARMAMENTO INICIAL</small><strong>{weapon.code} <em>{(weapon.id === 'parafal' || weapon.id === 'fal') ? '7.62' : weapon.fireMode}</em></strong></div></div>
          <button className="weapon-arrow" aria-label="Arma anterior" onClick={() => cycleWeapon(-1)}><ChevronLeft size={20} /></button>
          <WeaponPreview weapon={props.weapon} />
          <button className="weapon-arrow" aria-label="Próxima arma" onClick={() => cycleWeapon(1)}><ChevronRight size={20} /></button>
          <div className="weapon-caption"><span>{weapon.magSize} CARTUCHOS</span><small>{weapon.scopeZoom ? `LUNETA ${weapon.scopeZoom}X` : weapon.id === 'fal' ? 'MIRA DE FERRO' : weapon.category}</small></div>
        </div>
        <div className="lobby-room">
          <div><small>SUA SALA <span className={connected ? 'connection-good' : 'connection-wait'}>{connected ? 'CONECTADA' : props.networkStatus === 'local_only' ? 'REDE INDISPONÍVEL' : 'AGUARDANDO REDE'}</span></small><strong>{props.roomId}</strong></div>
          <button aria-label="Copiar link da sala" onClick={async () => { const ok = await props.onCopyLink(); setCopied(ok); setTimeout(() => setCopied(false), 2200); }} title="Compartilhar sala com amigos">{copied ? <Check size={18} /> : <Link2 size={18} />}<span>{copied ? 'Copiado' : 'Convidar'}</span></button>
          <button className="lobby-icon-button" onClick={() => props.onSettings('online')} aria-label="Configurar sala online"><Settings2 size={19} /></button>
        </div>
      </footer>

      {help && <div className="lobby-help-backdrop" onClick={() => setHelp(false)}><section className="lobby-help" role="dialog" aria-modal="true" aria-labelledby="help-title" onClick={event => event.stopPropagation()}>
        <button className="lobby-icon-button help-close" aria-label="Fechar instruções" onClick={() => setHelp(false)}><X size={20} /></button>
        <span className="lobby-eyebrow">PRONTO PARA A OPERAÇÃO</span><h2 id="help-title">Conheça os controles.</h2>
        {[['W A S D', 'Mover'], ['MOUSE', 'Olhar / botão esquerdo para atirar'], ['BOTÃO DIREITO', 'Mirar'], ['1 A 6', 'Trocar arma (5: Parafal / 6: G3)'], ['R', 'Recarregar'], ['SHIFT / ESPAÇO', 'Correr / pular'], ['F', 'Inspecionar arma'], ['TAB / ESC', 'Abrir menu']].map(([key, action]) => <div className="help-control" key={key}><kbd>{key}</kbd><span>{action}</span></div>)}
        <p>No online, compartilhe o link da sala e escolha times opostos. Os nomes dos times e o cenário fazem parte de uma partida fictícia.</p>
        <p><a href="/audio/CREDITS.txt" target="_blank" rel="noreferrer">Créditos das gravações de disparos</a> / <a href="/textures/CREDITS.txt" target="_blank" rel="noreferrer">Créditos das texturas</a></p>
        <button className="deploy-button" onClick={() => setHelp(false)}>VOLTAR À PREPARAÇÃO <ArrowRight size={18} /></button>
      </section></div>}
    </main>
  );
}