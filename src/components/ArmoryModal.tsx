import React, { useEffect, useState } from 'react';
import {
  Crosshair,
  ShieldAlert,
  Play,
  RotateCcw,
  Sliders,
  CheckCircle2,
  Flame,
  Zap,
  Volume2,
  VolumeX,
  Users,
  Monitor,
  Link2,
  Check,
  RefreshCw,
  Sparkles,
  Cpu,
} from 'lucide-react';
import {
  GAME_MODES,
  GameModeId,
  GRAPHICS_PRESET_ORDER,
  GRAPHICS_PRESETS,
  GraphicsPresetId,
  GraphicsSettings,
  PlayerHudTelemetry,
  RemotePlayerState,
  WEAPON_ORDER,
  WeaponId,
  WEAPONS_CATALOG,
  TeamId,
  TEAMS,
  MapId,
  MAPS,
} from '../types/game';
import { NetworkStatus } from '../utils/networkManager';

interface ArmoryModalProps {
  mapId: MapId;
  onMainMenu: () => void;
  audioVolume: number;
  onAudioVolume: (volume: number) => void;
  echoEnabled: boolean;
  onEchoEnabled: (enabled: boolean) => void;
  localTeam: TeamId | null;
  onChooseTeam: () => void;
  isOpen: boolean;
  isGameOver: boolean;
  activeTab: 'arsenal' | 'online' | 'graphics';
  onChangeTab: (tab: 'arsenal' | 'online' | 'graphics') => void;
  telemetry: PlayerHudTelemetry;
  gameMode: GameModeId;
  graphicsSettings: GraphicsSettings;
  hudScale: number;
  sensitivity: number;
  isMuted: boolean;
  networkStatus: NetworkStatus;
  roomId: string;
  inviteUrl: string;
  localCallsign: string;
  remotePlayers: RemotePlayerState[];
  onlineBotsEnabled: boolean;
  onSelectWeapon: (weaponId: WeaponId) => void;
  onSelectGameMode: (mode: GameModeId) => void;
  onSelectGraphicsPreset: (preset: GraphicsPresetId) => void;
  onUpdateCustomGraphics: (partial: Partial<GraphicsSettings>) => void;
  onChangeHudScale: (scale: number) => void;
  onChangeSensitivity: (val: number) => void;
  onToggleMute: () => void;
  onUpdateCallsign: (name: string) => void;
  onJoinRoom: (roomCode: string) => void;
  onToggleOnlineBots: () => void;
  onCopyInviteLink: () => Promise<boolean>;
  onResumeCombat: () => void;
  onRestartMission: () => void;
  onResupplyAll: () => void;
}

export const ArmoryModal: React.FC<ArmoryModalProps> = ({
  mapId,
  onMainMenu,
  audioVolume,
  onAudioVolume,
  echoEnabled,
  onEchoEnabled,
  localTeam,
  onChooseTeam,
  isOpen,
  isGameOver,
  activeTab,
  onChangeTab,
  telemetry,
  gameMode,
  graphicsSettings,
  hudScale,
  sensitivity,
  isMuted,
  networkStatus,
  roomId,
  inviteUrl,
  localCallsign,
  remotePlayers,
  onlineBotsEnabled,
  onSelectWeapon,
  onSelectGameMode,
  onSelectGraphicsPreset,
  onUpdateCustomGraphics,
  onChangeHudScale,
  onChangeSensitivity,
  onToggleMute,
  onUpdateCallsign,
  onJoinRoom,
  onToggleOnlineBots,
  onCopyInviteLink,
  onResumeCombat,
  onRestartMission,
  onResupplyAll,
}) => {
  const [callsignInput, setCallsignInput] = useState(localCallsign);
  const [roomCodeInput, setRoomCodeInput] = useState(roomId);
  const [copiedInvite, setCopiedInvite] = useState(false);

  useEffect(() => { setCallsignInput(localCallsign); }, [localCallsign]);
  useEffect(() => { setRoomCodeInput(roomId); }, [roomId]);

  if (!isOpen && !isGameOver) return null;

  const selectedSpec = WEAPONS_CATALOG[telemetry.activeWeapon];
  const accuracyPct =
    telemetry.shotsFired > 0
      ? Math.min(100, Math.round((telemetry.shotsHit / telemetry.shotsFired) * 100))
      : 100;

  const handleCopyInvite = async () => {
    setCopiedInvite(await onCopyInviteLink());
    setTimeout(() => setCopiedInvite(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090B0E]/86 p-4 backdrop-blur-md overflow-y-auto">
      <div className="hud-panel clip-tactical-lg relative w-full max-w-6xl border border-white/15 p-5 md:p-7 shadow-[0_24px_80px_rgba(0,0,0,0.88)] my-auto">
        {/* Top Command Header */}
        <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-[#FF5500]" />
              <span className="font-mono-telemetry text-xs font-bold uppercase tracking-[0.25em] text-[#FF5500]">
                VANGUARD // {MAPS[mapId].name.toUpperCase()} • ARSENAL & EQUIPES
              </span>
            </div>
            <h1 className="font-display mt-1 text-2xl md:text-3xl font-bold uppercase italic tracking-wider text-[#F1F5F9]">
              {isGameOver
                ? 'OPERADOR NEUTRALIZADO — RELATÓRIO DE COMBATE'
                : 'CENTRAL DE COMANDO, REDE ONLINE & GRÁFICOS 4K'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button onClick={onMainMenu} className="hud-panel clip-tactical-sm cursor-pointer px-3 py-2 text-xs font-bold text-[#eeb17a]">MAPAS / MENU INICIAL</button>
            <button onClick={onChooseTeam} className="hud-panel clip-tactical-sm cursor-pointer px-3 py-2 text-xs font-bold text-[#eeb17a]">
              {localTeam ? `${TEAMS[localTeam].name.toUpperCase()} / TROCAR TIME` : 'ESCOLHER TIME'}
            </button>
            <button
              onClick={onToggleMute}
              className="hud-panel clip-tactical-sm flex cursor-pointer items-center gap-2 px-3 py-2 text-xs font-bold uppercase tracking-wider text-[#8A99AD] hover:border-[#00F0FF] hover:text-[#F1F5F9]"
            >
              {isMuted ? (
                <>
                  <VolumeX className="h-4 w-4 text-[#FF1E42]" /> MUDO
                </>
              ) : (
                <>
                  <Volume2 className="h-4 w-4 text-[#00F0FF]" /> ÁUDIO
                </>
              )}
            </button>

            <button
              onClick={onResupplyAll}
              className="hud-panel-cyan clip-tactical-sm flex cursor-pointer items-center gap-2 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-[#00F0FF] transition hover:brightness-125"
            >
              <Zap className="h-4 w-4" />
              REABASTECER TUDO
            </button>

            <button
              onClick={onRestartMission}
              className="hud-panel clip-tactical-sm flex cursor-pointer items-center gap-2 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-[#F1F5F9] transition hover:border-[#FF1E42] hover:text-[#FF1E42]"
            >
              <RotateCcw className="h-4 w-4" />
              REINICIAR
            </button>

            {!isGameOver && (
              <button
                onClick={onResumeCombat}
                className="clip-tactical-sm flex cursor-pointer items-center gap-2 bg-[#FF5500] px-5 py-2.5 font-display text-sm font-bold uppercase italic tracking-wider text-[#090B0E] shadow-[0_0_24px_rgba(255,85,0,0.5)] transition hover:bg-[#ff6a1f]"
              >
                <Play className="h-4 w-4 fill-current" />
                VOLTAR AO JOGO 3D
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs: ARSENAL | MULTIPLAYER ONLINE | GRÁFICOS 4K/FHD */}
        <div className="mt-4 flex flex-wrap gap-2 border-b border-white/10 pb-4">
          <button
            onClick={() => onChangeTab('arsenal')}
            className={`clip-tactical-sm flex cursor-pointer items-center gap-2 px-5 py-2.5 font-display text-sm font-bold uppercase tracking-wider transition ${
              activeTab === 'arsenal'
                ? 'bg-[#FF5500] text-[#090B0E] shadow-[0_0_20px_rgba(255,85,0,0.4)]'
                : 'hud-panel text-[#8A99AD] hover:text-[#F1F5F9]'
            }`}
          >
            <Crosshair className="h-4 w-4" />
            1. ARSENAL & MODOS DE TIRO
          </button>

          <button
            onClick={() => onChangeTab('online')}
            className={`clip-tactical-sm flex cursor-pointer items-center gap-2 px-5 py-2.5 font-display text-sm font-bold uppercase tracking-wider transition ${
              activeTab === 'online'
                ? 'bg-[#00F0FF] text-[#090B0E] shadow-[0_0_20px_rgba(0,240,255,0.4)]'
                : 'hud-panel text-[#8A99AD] hover:text-[#F1F5F9]'
            }`}
          >
            <Users className="h-4 w-4" />
            2. MULTIPLAYER ONLINE (LINK)
            <span className="rounded bg-black/30 px-1.5 py-0.5 font-mono-telemetry text-[10px]">
              {remotePlayers.length + 1} ON
            </span>
          </button>

          <button
            onClick={() => onChangeTab('graphics')}
            className={`clip-tactical-sm flex cursor-pointer items-center gap-2 px-5 py-2.5 font-display text-sm font-bold uppercase tracking-wider transition ${
              activeTab === 'graphics'
                ? 'bg-[#10B981] text-[#090B0E] shadow-[0_0_20px_rgba(16,185,129,0.4)]'
                : 'hud-panel text-[#8A99AD] hover:text-[#F1F5F9]'
            }`}
          >
            <Monitor className="h-4 w-4" />
            3. GRÁFICOS 4K / FULL HD & FPS
            <span className="rounded bg-black/30 px-1.5 py-0.5 font-mono-telemetry text-[10px]">
              {graphicsSettings.preset.toUpperCase()}
            </span>
          </button>
        </div>

        {/* Game Over Alert Banner */}
        {isGameOver && (
          <div className="mt-4 flex flex-col items-center justify-between gap-4 rounded border border-[#FF1E42]/60 bg-[#FF1E42]/15 p-4 md:flex-row">
            <div className="flex items-center gap-3">
              <ShieldAlert className="h-8 w-8 shrink-0 text-[#FF1E42]" />
              <div>
                <div className="font-display text-lg font-bold uppercase italic text-[#F1F5F9]">
                  SUA UNIDADE FOI NEUTRALIZADA NA ONDA #{telemetry.wave}
                </div>
                <div className="text-xs text-[#8A99AD]">
                  Pontuação: <strong className="text-[#00F0FF]">{telemetry.score} PTS</strong> •
                  Abates: <strong className="text-[#F1F5F9]">{telemetry.kills}</strong> •
                  Headshots: <strong className="text-[#FF5500]">{telemetry.headshots}</strong> •
                  Precisão: <strong className="text-[#10B981]">{accuracyPct}%</strong>
                </div>
              </div>
            </div>
            <button
              onClick={onRestartMission}
              className="clip-tactical-sm flex cursor-pointer items-center gap-2 bg-[#FF1E42] px-6 py-2.5 font-display text-sm font-bold uppercase italic tracking-wider text-white shadow-[0_0_24px_rgba(255,30,66,0.5)] transition hover:bg-[#ff3858]"
            >
              <RotateCcw className="h-4 w-4" />
              REIMPLANTAR IMEDIATAMENTE
            </button>
          </div>
        )}

        {/* ==================== TAB 1: ARSENAL & MODES ==================== */}
        {activeTab === 'arsenal' && (
          <>
            <div className="mt-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold uppercase tracking-widest text-[#8A99AD]">
                  SELECIONE SEU ARMAMENTO PRIMÁRIO (TECLAS [1] A [6] OU SCROLL EM TEMPO REAL)
                </h2>
                <span className="font-mono-telemetry text-xs text-[#00F0FF]">
                  EQUIPADO: [{selectedSpec.slot}] {selectedSpec.code} // {selectedSpec.name}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                {WEAPON_ORDER.map((wId) => {
                  const spec = WEAPONS_CATALOG[wId];
                  const rt = telemetry.weaponsState[wId];
                  const isSelected = telemetry.activeWeapon === wId;

                  return (
                    <div
                      key={wId}
                      onClick={() => onSelectWeapon(wId)}
                      className={`clip-tactical flex cursor-pointer flex-col justify-between p-4 transition-all ${
                        isSelected
                          ? 'hud-panel-amber ring-1 ring-[#FF5500]'
                          : 'hud-panel hover:border-white/30'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span
                            className="rounded px-2 py-0.5 font-mono-telemetry text-[10px] font-bold uppercase"
                            style={{
                              backgroundColor: isSelected ? '#FF5500' : 'rgba(255,255,255,0.08)',
                              color: isSelected ? '#090B0E' : '#F1F5F9',
                            }}
                          >
                            TECLA [{spec.slot}] • {spec.fireMode}
                          </span>
                          {isSelected && (
                            <span className="flex items-center gap-1 font-mono-telemetry text-[10px] font-bold text-[#FF5500]">
                              <CheckCircle2 className="h-3.5 w-3.5" /> ATIVO
                            </span>
                          )}
                        </div>

                        <div className="mt-2">
                          <div className="text-[10px] font-bold uppercase tracking-widest text-[#8A99AD]">
                            {spec.category}
                          </div>
                          <h3 className="font-display text-xl font-bold uppercase italic tracking-wide text-[#F1F5F9]">
                            {spec.code}
                          </h3>
                          <div className="font-mono-telemetry text-[11px] text-[#00F0FF]">
                            {spec.caliber}
                          </div>
                        </div>

                        <p className="mt-2 text-xs leading-relaxed text-[#8A99AD]">
                          {spec.description}
                        </p>

                        <div className="mt-3.5 space-y-2 border-t border-white/10 pt-3">
                          {[
                            {
                              label: 'DANO POR DISPARO',
                              val: spec.normalizedStats.damage,
                              text:
                                spec.pellets > 1
                                  ? `${spec.damage}×${spec.pellets} (${spec.damage * spec.pellets})`
                                  : `${spec.damage} HP`,
                              color: '#FF5500',
                            },
                            {
                              label: 'CADÊNCIA (RPM)',
                              val: spec.normalizedStats.fireRate,
                              text: `${spec.rpm} RPM`,
                              color: '#00F0FF',
                            },
                            {
                              label: 'PRECISÃO ÓPTICA',
                              val: spec.normalizedStats.accuracy,
                              text: `${spec.normalizedStats.accuracy}%`,
                              color: '#10B981',
                            },
                            {
                              label: 'ALCANCE EFETIVO',
                              val: spec.normalizedStats.range,
                              text: `${spec.rangeMeters}m`,
                              color: '#38BDF8',
                            },
                            {
                              label: 'MOBILIDADE',
                              val: spec.normalizedStats.mobility,
                              text: `${Math.round(spec.mobility * 100)}%`,
                              color: '#F59E0B',
                            },
                          ].map((stat) => (
                            <div key={stat.label}>
                              <div className="flex justify-between font-mono-telemetry text-[10px]">
                                <span className="text-[#8A99AD]">{stat.label}</span>
                                <span className="font-bold text-[#F1F5F9]">{stat.text}</span>
                              </div>
                              <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                                <div
                                  className="h-full rounded-full transition-all duration-300"
                                  style={{
                                    width: `${stat.val}%`,
                                    backgroundColor: stat.color,
                                  }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="mt-4 border-t border-white/10 pt-2.5">
                        <div className="flex items-center justify-between font-mono-telemetry text-[11px]">
                          <span className="text-[#8A99AD]">
                            CARREGADOR:{' '}
                            <strong className="text-[#F1F5F9]">
                              {rt.mag}/{spec.magSize}
                            </strong>
                          </span>
                          <span className="text-[#FF5500]">
                            HEADSHOT: <strong>{spec.headshotMultiplier}x</strong>
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bottom Section: 4 Game Modes + Controls & Sensitivity */}
            <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <h3 className="font-display text-sm font-bold uppercase tracking-widest text-[#8A99AD]">
                  MODO DE OPERAÇÃO NA ARENA 3D
                </h3>
                <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {(Object.keys(GAME_MODES) as GameModeId[]).map((mId) => {
                    const mode = GAME_MODES[mId];
                    const active = gameMode === mId;
                    return (
                      <button
                        key={mId}
                        onClick={() => onSelectGameMode(mId)}
                        className={`clip-tactical-sm flex cursor-pointer flex-col justify-between p-3.5 text-left transition ${
                          active
                            ? 'hud-panel-cyan border-[#00F0FF]'
                            : 'hud-panel hover:border-white/30'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="font-mono-telemetry text-[10px] font-bold text-[#00F0FF]">
                              {mode.badge}
                            </span>
                            {active && <Flame className="h-3.5 w-3.5 text-[#00F0FF]" />}
                          </div>
                          <div className="font-display mt-1 text-sm font-bold uppercase italic text-[#F1F5F9]">
                            {mode.title}
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[#8A99AD]">
                            {mode.description}
                          </p>
                        </div>
                        <div className="mt-2.5 font-mono-telemetry text-[10px] font-bold uppercase text-[#10B981]">
                          {active ? '● MODO ATIVO' : 'CLIQUE PARA SELECIONAR'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="hud-panel clip-tactical-sm flex flex-col justify-between p-4">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-bold uppercase tracking-wider text-[#F1F5F9]">
                      ÁUDIO & COMANDOS
                    </span>
                    <Sliders className="h-4 w-4 text-[#FF5500]" />
                  </div>

                  <div className="mt-3">
                    <div className="flex justify-between font-mono-telemetry text-xs">
                      <span className="text-[#8A99AD]">SENSIBILIDADE DO MOUSE</span>
                      <span className="font-bold text-[#00F0FF]">{sensitivity.toFixed(2)}x</span>
                    </div>
                    <input
                      type="range"
                      min="0.25"
                      max="2.5"
                      step="0.05"
                      value={sensitivity}
                      onChange={(e) => onChangeSensitivity(parseFloat(e.target.value))}
                      className="mt-1.5 h-2 w-full cursor-pointer accent-[#FF5500]"
                    />
                  </div>

                  <label className="mt-3 block border-t border-white/10 pt-2.5">
                    <span className="font-mono-telemetry flex justify-between text-xs text-[#eeb17a]">VOLUME DOS DISPAROS <strong>{Math.round(audioVolume * 100)}%</strong></span>
                    <input aria-label="Volume dos disparos" type="range" min="0" max="1" step="0.05" value={audioVolume} onChange={event => onAudioVolume(Number(event.target.value))} className="mt-1.5 w-full accent-[#eeb17a]" />
                  </label>
                  <label className="mt-2 flex cursor-pointer items-center justify-between gap-3 text-xs text-[#c9d2d4]">
                    <span>Eco dos disparos <small className="block text-[#8A99AD]">Reflexos estéreo conforme o mapa.</small></span>
                    <input aria-label="Eco dos disparos" type="checkbox" checked={echoEnabled} onChange={event => onEchoEnabled(event.target.checked)} className="h-4 w-4 accent-[#eeb17a]" />
                  </label>

                  {/* HUD Scale Slider */}
                  <div className="mt-3 border-t border-white/10 pt-2.5">
                    <div className="flex justify-between font-mono-telemetry text-xs">
                      <span className="text-[#00F0FF] font-bold">TAMANHO DAS INFORMAÇÕES NA TELA (HUD)</span>
                      <span className="font-bold text-[#F1F5F9]">{Math.round(hudScale * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0.7"
                      max="1.35"
                      step="0.05"
                      value={hudScale}
                      onChange={(e) => onChangeHudScale(parseFloat(e.target.value))}
                      className="mt-1.5 h-2 w-full cursor-pointer accent-[#00F0FF]"
                    />
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-white/10 pt-3 font-mono-telemetry text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-[#8A99AD]">MOVIMENTO:</span>
                      <span className="text-[#F1F5F9]">WASD / SETAS</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8A99AD]">DISPARAR:</span>
                      <span className="text-[#FF5500]">BOTÃO ESQ</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8A99AD]">MIRA ÓPTICA:</span>
                      <span className="text-[#00F0FF]">BOTÃO DIR / [V]</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8A99AD]">RECARREGAR:</span>
                      <span className="text-[#F1F5F9]">TECLA [R]</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8A99AD]">SPRINT / PULO:</span>
                      <span className="text-[#F1F5F9]">SHIFT / ESPAÇO</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8A99AD]">TROCAR ARMA:</span>
                      <span className="text-[#FF5500]">[1-6] / SCROLL</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={onResumeCombat}
                  className="clip-tactical-sm mt-4 flex w-full cursor-pointer items-center justify-center gap-2 bg-[#FF5500] py-2.5 font-display text-sm font-bold uppercase italic tracking-wider text-[#090B0E] transition hover:bg-[#ff6a1f]"
                >
                  <Crosshair className="h-4 w-4" />
                  FECHAR E ATIRAR
                </button>
              </div>
            </div>
          </>
        )}

        {/* ==================== TAB 2: MULTIPLAYER ONLINE P2P ==================== */}
        {activeTab === 'online' && (
          <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left Column: Invite Link, Callsign, and Room Connection */}
            <div className="space-y-4 lg:col-span-7">
              <div className="hud-panel-cyan clip-tactical p-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Link2 className="h-5 w-5 text-[#00F0FF]" />
                    <h2 className="font-display text-lg font-bold uppercase italic tracking-wide text-[#F1F5F9]">
                      CONVIDAR JOGADORES PELO LINK DA PARTIDA
                    </h2>
                  </div>
                  <span className="rounded bg-[#10B981]/20 px-2.5 py-0.5 font-mono-telemetry text-xs font-bold text-[#10B981] border border-[#10B981]/40">
                    {networkStatus === 'connected_host'
                      ? 'SALA DISPONÍVEL'
                      : networkStatus === 'connected_peer'
                      ? 'REDE CONECTADA'
                      : networkStatus === 'local_only' ? 'SOMENTE NESTE NAVEGADOR' : 'CONECTANDO À REDE...'}
                  </span>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-[#8A99AD]">
                  Qualquer jogador que abrir o link abaixo entrará automaticamente na sua sala{' '}
                  <strong className="text-[#F1F5F9]">{roomId}</strong> ao selecionar Online por equipes. Escolham os times antes de entrar. O pareamento depende da disponibilidade da rede; mantenha o mesmo link aberto nos dispositivos.
                </p>

                {/* Shareable Invite Link Box */}
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    readOnly
                    value={inviteUrl}
                    className="font-mono-telemetry flex-1 rounded border border-[#00F0FF]/40 bg-[#090B0E]/90 px-3.5 py-2.5 text-xs text-[#00F0FF] outline-none"
                  />
                  <button
                    onClick={handleCopyInvite}
                    className="clip-tactical-sm flex cursor-pointer items-center justify-center gap-2 bg-[#00F0FF] px-5 py-2.5 font-display text-xs font-bold uppercase tracking-wider text-[#090B0E] transition hover:brightness-110"
                  >
                    {copiedInvite ? (
                      <>
                        <Check className="h-4 w-4" /> LINK COPIADO!
                      </>
                    ) : (
                      <>
                        <Link2 className="h-4 w-4" /> COPIAR LINK DO JOGO
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Operator Callsign & Room Code Customization */}
              <div className="hud-panel clip-tactical grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
                <div>
                  <label className="font-mono-telemetry block text-[11px] font-bold uppercase text-[#8A99AD]">
                    SEU CALLSIGN (NOME NA CABEÇA 3D)
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      type="text"
                      maxLength={14}
                      value={callsignInput}
                      onChange={(e) => setCallsignInput(e.target.value.toUpperCase())}
                      placeholder="EX: VIPER-BR"
                      className="font-mono-telemetry w-full rounded border border-white/15 bg-[#090B0E] px-3 py-2 text-xs font-bold text-[#F1F5F9] uppercase outline-none focus:border-[#FF5500]"
                    />
                    <button
                      onClick={() => onUpdateCallsign(callsignInput)}
                      className="cursor-pointer rounded bg-[#FF5500] px-3.5 py-2 font-mono-telemetry text-xs font-bold text-black transition hover:bg-[#ff6d24]"
                    >
                      SALVAR
                    </button>
                  </div>
                </div>

                <div>
                  <label className="font-mono-telemetry block text-[11px] font-bold uppercase text-[#8A99AD]">
                    CÓDIGO DA SALA (ENTRAR OU CRIAR)
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      type="text"
                      maxLength={12}
                      value={roomCodeInput}
                      onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                      placeholder="EX: VGD-1024"
                      className="font-mono-telemetry w-full rounded border border-white/15 bg-[#090B0E] px-3 py-2 text-xs font-bold text-[#00F0FF] uppercase outline-none focus:border-[#00F0FF]"
                    />
                    <button
                      onClick={() => onJoinRoom(roomCodeInput)}
                      className="flex cursor-pointer items-center gap-1 rounded bg-white/15 px-3.5 py-2 font-mono-telemetry text-xs font-bold text-[#F1F5F9] transition hover:bg-[#00F0FF] hover:text-black"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> CONECTAR
                    </button>
                  </div>
                </div>

                {/* Toggle Bots in Online Arena */}
                <div className="sm:col-span-2 flex items-center justify-between border-t border-white/10 pt-3">
                  <div>
                    <div className="font-display text-sm font-bold uppercase text-[#F1F5F9]">
                      BOTS DE TREINO LOCAIS
                    </div>
                    <div className="text-xs text-[#8A99AD]">
                      Adiciona oponentes de treino apenas neste dispositivo. Para uma partida entre amigos, mantenha desativado.
                    </div>
                  </div>
                  <button
                    onClick={onToggleOnlineBots}
                    className={`clip-tactical-sm cursor-pointer px-4 py-2 font-mono-telemetry text-xs font-bold uppercase transition ${
                      onlineBotsEnabled
                        ? 'bg-[#10B981] text-[#090B0E]'
                        : 'bg-white/10 text-[#8A99AD]'
                    }`}
                  >
                    {onlineBotsEnabled ? 'BOTS + PVP: ATIVO' : 'APENAS JOGADORES PVP'}
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column: Live Online Room Scoreboard */}
            <div className="hud-panel clip-tactical flex flex-col justify-between p-5 lg:col-span-5">
              <div>
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-[#00F0FF]" />
                    <span className="font-display text-sm font-bold uppercase tracking-wider text-[#F1F5F9]">
                      OPERADORES NA SALA ({remotePlayers.length + 1})
                    </span>
                  </div>
                  <span className="font-mono-telemetry text-[11px] text-[#00F0FF]">{roomId}</span>
                </div>

                <div className="mt-3 space-y-2">
                  {/* Local Player Row */}
                  <div className="flex items-center justify-between rounded border border-[#FF5500]/50 bg-[#FF5500]/10 px-3 py-2">
                    <div className="flex items-center gap-2.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#FF5500]" />
                      <div>
                        <div className="font-display text-sm font-bold text-[#F1F5F9]">
                          {localCallsign} <span className="text-[10px] text-[#FF5500]">(VOCÊ)</span>
                        </div>
                        <div className="font-mono-telemetry text-[10px] text-[#8A99AD]">
                          ARMA: {WEAPONS_CATALOG[telemetry.activeWeapon].code} • {Math.round(telemetry.hp)} HP
                        </div>
                      </div>
                    </div>
                    <div className="font-mono-telemetry text-right text-xs">
                      <div className="font-bold text-[#F1F5F9]">
                        {telemetry.kills} ABATES / {telemetry.deaths} MORTES
                      </div>
                      <div className="text-[10px] text-[#10B981]">0ms LOCAL</div>
                    </div>
                  </div>

                  {/* Connected Remote Players */}
                  {remotePlayers.length === 0 ? (
                    <div className="rounded border border-dashed border-white/15 bg-black/30 p-5 text-center">
                      <div className="font-display text-sm font-bold uppercase text-[#8A99AD]">
                        AGUARDANDO OUTROS JOGADORES ABRIREM O LINK...
                      </div>
                      <p className="mt-1 text-xs text-[#4B586B]">
                        Envie o link copiado para um amigo ou abra o link em outra janela do
                        navegador para testar o combate PvP em 3D instantaneamente!
                      </p>
                    </div>
                  ) : (
                    remotePlayers.map((rp) => (
                      <div
                        key={rp.id}
                        className="flex items-center justify-between rounded border border-[#00F0FF]/40 bg-[#00F0FF]/10 px-3 py-2"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="h-2.5 w-2.5 rounded-full bg-[#00F0FF] animate-pulse" />
                          <div>
                            <div className="font-display text-sm font-bold text-[#F1F5F9]">
                              {rp.callsign} <span className="text-[10px] text-[#eeb17a]">{rp.team ? TEAMS[rp.team].name.toUpperCase() : 'NO LOBBY'}</span>
                            </div>
                            <div className="font-mono-telemetry text-[10px] text-[#8A99AD]">
                              ARMA: {WEAPONS_CATALOG[rp.weapon]?.code || 'M4'} • {Math.round(rp.hp)} HP
                            </div>
                          </div>
                        </div>
                        <div className="font-mono-telemetry text-right text-xs">
                          <div className="font-bold text-[#F1F5F9]">
                            {rp.kills} ABATES / {rp.deaths} MORTES
                          </div>
                          <div className="text-[10px] text-[#00F0FF]">{rp.deployed ? 'EM PARTIDA' : 'ESCOLHENDO TIME'}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <button
                onClick={onResumeCombat}
                className="clip-tactical-sm mt-5 flex w-full cursor-pointer items-center justify-center gap-2 bg-[#00F0FF] py-3 font-display text-sm font-bold uppercase italic tracking-wider text-[#090B0E] transition hover:brightness-110"
              >
                <Play className="h-4 w-4 fill-current" />
                ENTRAR NA ARENA ONLINE AGORA
              </button>
            </div>
          </div>
        )}

        {/* ==================== TAB 3: GRAPHICS 4K / FULL HD & PERFORMANCE ==================== */}
        {activeTab === 'graphics' && (
          <div className="mt-5 space-y-5">
            {/* Live Hardware Telemetry Banner */}
            <div className="hud-panel clip-tactical flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <Cpu className="h-7 w-7 text-[#10B981]" />
                <div>
                  <div className="font-mono-telemetry text-[10px] uppercase tracking-widest text-[#10B981]">
                    TELEMETRIA DE RENDERIZAÇÃO WEBGL 3D EM TEMPO REAL
                  </div>
                  <div className="font-display text-lg font-bold uppercase text-[#F1F5F9]">
                    RESOLUÇÃO ATUAL: <span className="text-[#00F0FF]">{telemetry.renderResolutionLabel}</span> • TAXA DE QUADROS: <span className="text-[#10B981]">{telemetry.fps} FPS</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => onSelectGraphicsPreset('low')}
                  className="clip-tactical-sm cursor-pointer bg-white/10 px-3 py-2 font-mono-telemetry text-xs font-bold text-[#F1F5F9] hover:bg-[#FF5500] hover:text-black"
                >
                  MODO LEVE (PC FRACO/CELULAR)
                </button>
                <button
                  onClick={() => onSelectGraphicsPreset('4k')}
                  className="clip-tactical-sm cursor-pointer bg-[#00F0FF] px-3.5 py-2 font-mono-telemetry text-xs font-bold text-[#090B0E] hover:brightness-110"
                >
                  ATIVAR 4K ULTRA HD REALISTA
                </button>
              </div>
            </div>

            {/* 5 Graphics Presets Cards */}
            <div>
              <h3 className="font-display text-sm font-bold uppercase tracking-widest text-[#8A99AD]">
                ESCOLHA O PERFIL GRÁFICO DE ACORDO COM O SEU DISPOSITIVO
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {GRAPHICS_PRESET_ORDER.map((pId) => {
                  const p = GRAPHICS_PRESETS[pId];
                  const isSelected = graphicsSettings.preset === pId;
                  return (
                    <div
                      key={pId}
                      onClick={() => onSelectGraphicsPreset(pId)}
                      className={`clip-tactical flex cursor-pointer flex-col justify-between p-4 transition-all ${
                        isSelected
                          ? 'hud-panel-cyan ring-1 ring-[#00F0FF]'
                          : 'hud-panel hover:border-white/30'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="rounded bg-white/10 px-2 py-0.5 font-mono-telemetry text-[10px] font-bold uppercase text-[#00F0FF]">
                            {pId === '4k' ? '2160P 4K' : pId === 'high' ? '1080P FHD' : pId.toUpperCase()}
                          </span>
                          {isSelected && <Sparkles className="h-4 w-4 text-[#00F0FF]" />}
                        </div>
                        <h4 className="font-display mt-2 text-base font-bold uppercase italic text-[#F1F5F9]">
                          {p.label.split('//')[1] || p.label}
                        </h4>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#8A99AD]">
                          {p.subtitle}
                        </p>
                      </div>

                      <div className="mt-4 space-y-1 border-t border-white/10 pt-2.5 font-mono-telemetry text-[10px] text-[#8A99AD]">
                        <div className="flex justify-between">
                          <span>ESCALA:</span>
                          <strong className="text-[#F1F5F9]">{Math.round(p.resolutionScale * 100)}%</strong>
                        </div>
                        <div className="flex justify-between">
                          <span>SOMBRAS:</span>
                          <strong className="text-[#F1F5F9]">
                            {p.shadowQuality === 'off' ? 'DESATIVADAS' : `${p.shadowMapSize}PX`}
                          </strong>
                        </div>
                        <div className="flex justify-between">
                          <span>HDR BLOOM / CAS:</span>
                          <strong className={p.bloomEnabled ? 'text-[#10B981]' : 'text-[#8A99AD]'}>
                            {p.bloomEnabled ? 'ATIVO' : 'OFF'}
                          </strong>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Granular Custom Graphics & Lighting Settings */}
            <div className="hud-panel clip-tactical grid grid-cols-1 gap-4 p-5 md:grid-cols-3">
              <div className="space-y-3">
                <div>
                  <div className="flex justify-between font-mono-telemetry text-xs">
                    <span className="text-[#8A99AD]">ESCALA DE RESOLUÇÃO (SUPERSAMPLING)</span>
                    <span className="font-bold text-[#00F0FF]">
                      {Math.round(graphicsSettings.resolutionScale * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.6"
                    max="2.25"
                    step="0.05"
                    value={graphicsSettings.resolutionScale}
                    onChange={(e) =>
                      onUpdateCustomGraphics({ resolutionScale: parseFloat(e.target.value) })
                    }
                    className="mt-1.5 h-2 w-full cursor-pointer accent-[#00F0FF]"
                  />
                  <div className="mt-0.5 flex justify-between font-mono-telemetry text-[10px] text-[#4B586B]">
                    <span>60% (LEVE)</span>
                    <span>135% (FULL HD)</span>
                    <span>225% (4K UHD)</span>
                  </div>
                </div>

                {/* Brightness / Gamma Slider */}
                <div className="border-t border-white/10 pt-2.5">
                  <div className="flex justify-between font-mono-telemetry text-xs">
                    <span className="text-[#FF5500] font-bold">GAMA / BRILHO DA ARENA</span>
                    <span className="font-bold text-[#F1F5F9]">
                      {Math.round((graphicsSettings.brightness || 1.0) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.65"
                    max="1.45"
                    step="0.05"
                    value={graphicsSettings.brightness || 1.0}
                    onChange={(e) =>
                      onUpdateCustomGraphics({ brightness: parseFloat(e.target.value) })
                    }
                    className="mt-1.5 h-2 w-full cursor-pointer accent-[#FF5500]"
                  />
                  <div className="mt-2 grid grid-cols-3 gap-1.5 font-mono-telemetry text-[10px]">
                    {[
                      { id: 'floodlight', label: 'HOLOFOTES' },
                      { id: 'daylight', label: 'DIA SOLAR' },
                      { id: 'tactical_night', label: 'NOTURNO' },
                    ].map((lm) => (
                      <button
                        key={lm.id}
                        onClick={() =>
                          onUpdateCustomGraphics({
                            lightingMode: lm.id as GraphicsSettings['lightingMode'],
                          })
                        }
                        className={`cursor-pointer rounded py-1 font-bold transition ${
                          graphicsSettings.lightingMode === lm.id
                            ? 'bg-[#FF5500] text-black'
                            : 'bg-white/10 text-[#8A99AD] hover:text-white'
                        }`}
                      >
                        {lm.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-2 border-t border-white/10 pt-3 md:border-l md:border-t-0 md:pl-4 md:pt-0">
                <label className="flex cursor-pointer items-center justify-between text-xs">
                  <span className="font-semibold text-[#F1F5F9]">
                    PÓS-PROCESSAMENTO HDR BLOOM
                  </span>
                  <input
                    type="checkbox"
                    checked={graphicsSettings.bloomEnabled}
                    onChange={(e) =>
                      onUpdateCustomGraphics({ bloomEnabled: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#00F0FF]"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between text-xs">
                  <span className="font-semibold text-[#F1F5F9]">
                    FILTRO DE NITIDEZ 4K (CAS SHARPENING)
                  </span>
                  <input
                    type="checkbox"
                    checked={graphicsSettings.sharpenCasEnabled}
                    onChange={(e) =>
                      onUpdateCustomGraphics({ sharpenCasEnabled: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#00F0FF]"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between text-xs">
                  <span className="font-semibold text-[#F1F5F9]">
                    REFLEXOS METÁLICOS PBR & SOMBRAS 3D
                  </span>
                  <input
                    type="checkbox"
                    checked={graphicsSettings.pbrEnvReflections}
                    onChange={(e) =>
                      onUpdateCustomGraphics({
                        pbrEnvReflections: e.target.checked,
                        shadowQuality: e.target.checked ? 'high' : 'off',
                      })
                    }
                    className="h-4 w-4 accent-[#00F0FF]"
                  />
                </label>
              </div>

              <div className="flex flex-col justify-between border-t border-white/10 pt-3 md:border-l md:border-t-0 md:pl-4 md:pt-0">
                <div>
                  <div className="flex justify-between font-mono-telemetry text-xs">
                    <span className="font-bold text-[#00F0FF]">
                      TAMANHO DAS INFORMAÇÕES NA TELA (HUD)
                    </span>
                    <span className="font-bold text-[#F1F5F9]">{Math.round(hudScale * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.7"
                    max="1.35"
                    step="0.05"
                    value={hudScale}
                    onChange={(e) => onChangeHudScale(parseFloat(e.target.value))}
                    className="mt-1.5 h-2 w-full cursor-pointer accent-[#00F0FF]"
                  />
                  <div className="mt-0.5 flex justify-between font-mono-telemetry text-[10px] text-[#4B586B]">
                    <span>70% (COMPACTO)</span>
                    <span>100% (PADRÃO)</span>
                    <span>135% (GRANDE)</span>
                  </div>
                </div>

                <label className="mt-3 flex cursor-pointer items-center justify-between border-t border-white/10 pt-2.5 text-xs">
                  <div>
                    <div className="font-bold text-[#10B981]">
                      PROTEÇÃO AUTOMÁTICA CONTRA TRAVAMENTOS
                    </div>
                    <div className="text-[11px] text-[#8A99AD]">
                      Reduz automaticamente os gráficos caso o dispositivo fique abaixo de 28 FPS.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={graphicsSettings.autoAdaptFps}
                    onChange={(e) =>
                      onUpdateCustomGraphics({ autoAdaptFps: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#10B981]"
                  />
                </label>

                <button
                  onClick={onResumeCombat}
                  className="clip-tactical-sm mt-3 flex w-full cursor-pointer items-center justify-center gap-2 bg-[#10B981] py-2.5 font-display text-xs font-bold uppercase italic tracking-wider text-[#090B0E] transition hover:brightness-110"
                >
                  APLICAR GRÁFICOS E VOLTAR AO COMBATE
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
