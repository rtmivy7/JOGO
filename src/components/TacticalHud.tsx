import React, { useState } from 'react';
import {
  Crosshair,
  Shield,
  Heart,
  Volume2,
  VolumeX,
  Sliders,
  RotateCcw,
  Zap,
  Target,
  Award,
  Users,
  Link2,
  Check,
  Monitor,
  AlertTriangle,
  Sun,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ArenaLightingMode,
  FloatingDamage,
  GameModeId,
  GAME_MODES,
  GraphicsPresetId,
  GRAPHICS_PRESETS,
  KillFeedEntry,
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

interface TacticalHudProps {
  telemetry: PlayerHudTelemetry;
  killFeed: KillFeedEntry[];
  floatingDamages: FloatingDamage[];
  gameMode: GameModeId;
  mapId: MapId;
  graphicsPreset: GraphicsPresetId;
  lightingMode: ArenaLightingMode;
  hudScale: number;
  localTeam: TeamId | null;
  networkStatus: NetworkStatus;
  roomId: string;
  localCallsign: string;
  remotePlayers: RemotePlayerState[];
  isPointerLocked: boolean;
  isMuted: boolean;
  onSelectWeapon: (weaponId: WeaponId) => void;
  onTriggerReload: () => void;
  onToggleAds: () => void;
  onTriggerInspect: () => void;
  onOpenArmory: (tab?: 'arsenal' | 'online' | 'graphics') => void;
  onToggleMute: () => void;
  onCycleLightingMode: () => void;
  onChangeHudScale: (scale: number) => void;
  onRequestPointerLock: () => void;
  onQuickFireTest: () => void;
  onCopyInviteLink: () => Promise<boolean>;
  onQuickOptimizeGraphics: () => void;
}

export const TacticalHud: React.FC<TacticalHudProps> = ({
  telemetry,
  killFeed,
  floatingDamages,
  gameMode,
  mapId,
  graphicsPreset,
  lightingMode,
  hudScale,
  localTeam,
  networkStatus,
  roomId,
  localCallsign,
  remotePlayers,
  isPointerLocked,
  isMuted,
  onSelectWeapon,
  onTriggerReload,
  onToggleAds,
  onTriggerInspect,
  onOpenArmory,
  onToggleMute,
  onCycleLightingMode,
  onChangeHudScale,
  onRequestPointerLock,
  onQuickFireTest,
  onCopyInviteLink,
  onQuickOptimizeGraphics,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);

  const activeSpec = WEAPONS_CATALOG[telemetry.activeWeapon];
  const activeRuntime = telemetry.weaponsState[telemetry.activeWeapon];
  const isLowAmmo = activeRuntime.mag <= Math.ceil(activeSpec.magSize * 0.25);
  const isLowHp = telemetry.hp <= 30;
  const isScoped = telemetry.isAds && !telemetry.isReloading && (!!activeSpec.scopeZoom || telemetry.activeWeapon === 'sniper');
  const accuracyPct =
    telemetry.shotsFired > 0
      ? Math.min(100, Math.round((telemetry.shotsHit / telemetry.shotsFired) * 100))
      : 100;

  if (isScoped) {
    return <div className="pointer-events-none fixed inset-0 z-30">
      {telemetry.damageFlashAlpha > 0.01 && <div className="absolute inset-0" style={{ opacity: telemetry.damageFlashAlpha, boxShadow: 'inset 0 0 80px #a63236' }} />}
      <div className="font-mono-telemetry absolute bottom-7 left-7 text-sm text-[#d9ddd8]">
        <span data-testid="player-health" className={isLowHp ? 'text-[#ff6378]' : ''}>{Math.max(0, Math.round(telemetry.hp))} HP</span>
        <span className="ml-4 text-[#8eafb8]">{Math.round(telemetry.armor)} COLETE</span>
      </div>
      <div className="font-mono-telemetry absolute bottom-7 right-7 text-right text-[#e8d6bf]">
        <div className="text-xs">{activeSpec.code}</div>
        <div className="mt-1 text-2xl">{activeRuntime.mag}<span className="text-sm text-[#8a949c]"> / {activeRuntime.reserve}</span></div>
      </div>
      <div className="font-mono-telemetry absolute bottom-8 left-1/2 -translate-x-1/2 text-[9px] text-[#8a949c]">MIRA ÓPTICA (ADS)</div>
      {floatingDamages.map(damage => <div key={damage.id} className="animate-damage-number font-mono-telemetry absolute text-sm text-[#f0d8b3]" style={{ left: `${damage.x}%`, top: `${damage.y}%` }}>-{damage.amount}</div>)}
    </div>;
  }

  const getCompassCardinal = (deg: number) => {
    const dirs = ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'];
    return dirs[Math.round(deg / 45) % 8];
  };

  const handleCopyClick = async () => {
    setCopiedLink(await onCopyInviteLink());
    setTimeout(() => setCopiedLink(false), 2400);
  };

  const lightingLabel =
    lightingMode === 'daylight'
      ? 'DIA SOLAR'
      : lightingMode === 'floodlight'
      ? 'HOLOFOTES'
      : 'NOTURNO';

  return (
    <div className="tactical-hud pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 md:p-6">
      {/* Subtle Scanline & Ballistic Visor Vignette */}
      <div className="scanline-overlay pointer-events-none fixed inset-0 opacity-10" />

      {/* Crimson Radial Damage Flash Vignette when taking incoming fire */}
      {telemetry.damageFlashAlpha > 0.01 && (
        <div
          className="pointer-events-none fixed inset-0 transition-opacity duration-75"
          style={{
            opacity: Math.min(0.88, telemetry.damageFlashAlpha),
            background:
              'radial-gradient(circle at center, transparent 42%, rgba(255, 30, 66, 0.45) 78%, rgba(255, 10, 45, 0.85) 100%)',
          }}
        />
      )}

      {/* Directional Incoming Fire Arc Indicator around center */}
      {telemetry.damageDirectionRad !== null && telemetry.damageFlashAlpha > 0.08 && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
          <div
            className="h-56 w-56 rounded-full"
            style={{
              transform: `rotate(${telemetry.damageDirectionRad}rad)`,
              borderTop: '5px solid #FF1E42',
              boxShadow: '0 -12px 24px rgba(255, 30, 66, 0.65)',
              opacity: Math.min(1, telemetry.damageFlashAlpha * 1.5),
            }}
          />
        </div>
      )}

      {/* Floating 3D-Projected Damage Numbers */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        {floatingDamages.map((dmg) => (
          <div
            key={dmg.id}
            className="animate-damage-number font-mono-telemetry absolute font-bold tracking-tight"
            style={{
              left: `${dmg.x}%`,
              top: `${dmg.y}%`,
              color: dmg.isHeadshot ? '#FF5500' : dmg.isKill ? '#FF1E42' : '#F1F5F9',
              fontSize: dmg.isHeadshot ? '1.35rem' : '1.05rem',
              textShadow: '0 2px 8px rgba(0,0,0,0.95)',
            }}
          >
            -{dmg.amount} {dmg.isHeadshot ? '⌖ HEADSHOT' : ''}
          </div>
        ))}
      </div>

      {/* Wave / Supply Center-Top Tactical Notification Banner */}
      {telemetry.waveAnnouncement && (
        <div className="pointer-events-none fixed left-1/2 top-20 z-30 -translate-x-1/2">
          <div
            className="hud-panel-amber clip-tactical px-6 py-2 text-center"
            style={{ zoom: hudScale }}
          >
            <div className="font-mono-telemetry text-[10px] tracking-[0.25em] text-[#FF5500]">
              TRANSMISSÃO DE COMANDO // VANGUARD
            </div>
            <div className="font-display text-xl font-bold uppercase italic tracking-wider text-[#F1F5F9]">
              {telemetry.waveAnnouncement}
            </div>
          </div>
        </div>
      )}

      {telemetry.supplyMessage && !telemetry.waveAnnouncement && (
        <div className="pointer-events-none fixed left-1/2 top-24 z-30 -translate-x-1/2">
          <div
            className="hud-panel-cyan clip-tactical-sm px-4 py-1.5 text-center"
            style={{ zoom: hudScale }}
          >
            <span className="font-mono-telemetry text-xs font-bold tracking-wider text-[#00F0FF]">
              + {telemetry.supplyMessage}
            </span>
          </div>
        </div>
      )}

      {/* Low FPS Adaptive Hardware Warning Banner */}
      {telemetry.lowFpsWarning && graphicsPreset !== 'low' && (
        <div className="pointer-events-auto fixed left-1/2 top-36 z-30 -translate-x-1/2">
          <div className="hud-panel clip-tactical-sm flex items-center gap-3 border border-[#FF5500] bg-[#090B0E]/95 px-4 py-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#FF5500]" />
            <span className="font-mono-telemetry text-xs text-[#F1F5F9]">
              Queda de FPS detectada em{' '}
              <strong>{GRAPHICS_PRESETS[graphicsPreset].label.split('//')[0]}</strong>
            </span>
            <button
              onClick={onQuickOptimizeGraphics}
              className="cursor-pointer rounded bg-[#FF5500] px-2.5 py-1 font-mono-telemetry text-[10px] font-bold uppercase text-black transition hover:bg-[#ff6d24]"
            >
              OTIMIZAR GRÁFICOS p/ ESTE DISPOSITIVO
            </button>
          </div>
        </div>
      )}

      {/* ==================== TOP ROW ==================== */}
      <div className="flex items-start justify-between gap-4">
        {/* TOP-LEFT: Tactical Radar + Wave & Online Lobby Telemetry (Scaled by hudScale!) */}
        <div
          className="flex flex-col gap-2 origin-top-left transition-transform duration-150"
          style={{ zoom: hudScale }}
        >
          <div className="flex items-start gap-3">
            {/* Circular 3D Radar (160m Arena Range) */}
            <div className="hud-panel relative flex h-28 w-28 shrink-0 items-center justify-center rounded-full border border-[#00F0FF]/40 bg-[#090B0E]/85 shadow-[0_0_25px_rgba(0,240,255,0.15)]">
              <div className="absolute h-20 w-20 rounded-full border border-[#00F0FF]/20" />
              <div className="absolute h-10 w-10 rounded-full border border-[#00F0FF]/20" />
              <div className="absolute h-full w-[1px] bg-[#00F0FF]/15" />
              <div className="absolute h-[1px] w-full bg-[#00F0FF]/15" />
              <div
                className="absolute bottom-1/2 h-12 w-12 origin-bottom"
                style={{
                  background:
                    'conic-gradient(from -32deg at 50% 100%, rgba(0, 240, 255, 0.28) 0deg, rgba(0, 240, 255, 0.02) 64deg, transparent 65deg)',
                }}
              />
              <div className="z-10 h-2.5 w-2.5 rounded-full bg-[#00F0FF] shadow-[0_0_8px_#00F0FF]" />

              {/* Supply Item Blips (Medkits, Vests, Ammo) */}
              {telemetry.supplyBlips.map((sBlip) => {
                const px = sBlip.relX * 44;
                const py = sBlip.relZ * 44;
                const sColor =
                  sBlip.type === 'medkit'
                    ? '#10B981'
                    : sBlip.type === 'vest'
                    ? '#00F0FF'
                    : '#F59E0B';
                return (
                  <div
                    key={sBlip.id}
                    className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rotate-45 opacity-80"
                    style={{
                      left: `calc(50% + ${px}px)`,
                      top: `calc(50% + ${py}px)`,
                      backgroundColor: sColor,
                    }}
                  />
                );
              })}

              {/* Enemy & Online Player Blips */}
              {telemetry.radarBlips.map((blip) => {
                const px = blip.relX * 44;
                const py = blip.relZ * 44;
                const isOnlinePlayer = blip.enemyClass === 'operator_pvp';
                const isAlly = !!localTeam && blip.team === localTeam;
                return (
                  <div
                    key={blip.id}
                    className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-transform duration-75"
                    style={{
                      left: `calc(50% + ${px}px)`,
                      top: `calc(50% + ${py}px)`,
                      backgroundColor: isAlly
                        ? '#70b9ed'
                        : blip.enemyClass === 'target'
                        ? '#10B981'
                        : blip.isFiring
                        ? '#FF5500'
                        : '#FF1E42',
                      boxShadow: isAlly
                        ? '0 0 10px #70b9ed'
                        : blip.isFiring
                        ? '0 0 10px #FF5500'
                        : '0 0 6px #FF1E42',
                      border: isOnlinePlayer ? '1.5px solid #FFFFFF' : 'none',
                    }}
                  />
                );
              })}

              {/* Compass Bearing Badge */}
              <div className="font-mono-telemetry absolute -bottom-2 rounded bg-[#090B0E] px-2 py-0.5 text-[10px] font-bold text-[#00F0FF] border border-[#00F0FF]/40">
                {String(Math.round(telemetry.compassHeadingDeg)).padStart(3, '0')}°{' '}
                {getCompassCardinal(telemetry.compassHeadingDeg)}
              </div>
            </div>

            {/* Mission & Wave Telemetry Card */}
            <div className="hud-panel clip-tactical px-4 py-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#FF5500] animate-pulse" />
                  <span className="font-mono-telemetry text-[11px] font-bold uppercase tracking-widest text-[#FF5500]">
                    {MAPS[mapId].name.toUpperCase()} / {localTeam ? TEAMS[localTeam].name.toUpperCase() : GAME_MODES[gameMode].badge}
                  </span>
                </div>
                <span className="font-mono-telemetry rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-[#00F0FF]">
                  OP: {localCallsign}
                </span>
              </div>

              <div className="mt-1 flex items-baseline gap-4">
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8A99AD]">
                    ONDA TÁTICA
                  </div>
                  <div className="font-display text-2xl font-bold italic text-[#F1F5F9]">
                    #{String(telemetry.wave).padStart(2, '0')}
                  </div>
                </div>
                <div className="h-7 w-[1px] bg-white/10" />
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8A99AD]">
                    ALVOS NA ARENA
                  </div>
                  <div className="font-mono-telemetry text-xl font-bold text-[#FF1E42]">
                    {String(telemetry.enemiesRemaining + remotePlayers.filter(player => player.deployed && player.team !== localTeam && player.hp > 0).length).padStart(2, '0')}
                  </div>
                </div>
                <div className="h-7 w-[1px] bg-white/10" />
                <div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8A99AD]">
                    PONTUAÇÃO
                  </div>
                  <div className="font-mono-telemetry text-xl font-bold text-[#00F0FF]">
                    {telemetry.score.toLocaleString('pt-BR')}
                  </div>
                </div>
              </div>

              {/* Secondary Stats Row */}
              <div className="font-mono-telemetry mt-1.5 flex items-center gap-2.5 border-t border-white/10 pt-1.5 text-[11px] text-[#8A99AD]">
                <span>
                  ABATES: <strong className="text-[#F1F5F9]">{telemetry.kills}</strong>
                </span>
                <span>•</span>
                <span>
                  MORTES: <strong className="text-[#FF1E42]">{telemetry.deaths}</strong>
                </span>
                <span>•</span>
                <span>
                  HEADSHOTS: <strong className="text-[#FF5500]">{telemetry.headshots}</strong>
                </span>
                <span>•</span>
                <span>
                  PRECISÃO: <strong className="text-[#10B981]">{accuracyPct}%</strong>
                </span>
              </div>
            </div>
          </div>

          {/* ONLINE MULTIPLAYER INVITE BAR (Directly accessible on HUD!) */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-2">
            <div className="hud-panel-cyan clip-tactical-sm flex items-center gap-2.5 px-3 py-1.5">
              <Users className="h-3.5 w-3.5 text-[#00F0FF]" />
              <div className="font-mono-telemetry text-[11px]">
                <span className="text-[#8A99AD]">SALA ONLINE:</span>{' '}
                <strong className="text-[#F1F5F9]">{roomId}</strong>
                <span className="ml-2 rounded bg-[#10B981]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#10B981]">
                  {remotePlayers.length + 1} JOGADOR(ES)
                </span>
              </div>
              <button
                onClick={handleCopyClick}
                className="flex cursor-pointer items-center gap-1 rounded bg-[#00F0FF] px-2.5 py-1 font-mono-telemetry text-[10px] font-bold uppercase text-[#090B0E] transition hover:brightness-110"
                title="Copie e envie este link para seus amigos jogarem com você em qualquer dispositivo!"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3 w-3" /> LINK COPIADO!
                  </>
                ) : (
                  <>
                    <Link2 className="h-3 w-3" /> COPIAR LINK DA SALA
                  </>
                )}
              </button>
              <button
                onClick={() => onOpenArmory('online')}
                className="cursor-pointer rounded bg-white/10 px-2 py-1 font-mono-telemetry text-[10px] font-bold text-[#F1F5F9] hover:bg-white/20"
              >
                TROCAR SALA
              </button>
            </div>

            {/* Connected Remote Players Mini-Roster */}
            {remotePlayers.length > 0 && (
              <div className="hud-panel clip-tactical-sm flex items-center gap-2 px-3 py-1 font-mono-telemetry text-[10px]">
                <span className="text-[#10B981]">● ONLINE:</span>
                {remotePlayers.slice(0, 3).map((rp) => (
                  <span key={rp.id} className="rounded bg-white/10 px-1.5 py-0.5 text-[#F1F5F9]">
                    {rp.callsign} ({rp.kills}K/{rp.deaths}D • {rp.team ? TEAMS[rp.team].name : 'LOBBY'})
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* CENTER-TOP: Pointer Lock Status / Quick Controls Bar */}
        <div
          className="pointer-events-auto hud-extra-controls hidden flex-col items-center gap-1.5 origin-top transition-transform duration-150"
          style={{ zoom: hudScale }}
        >
          {!isPointerLocked ? (
            <div className="flex items-center gap-2">
              <button
                onClick={onRequestPointerLock}
                className="hud-panel-amber clip-tactical-sm flex cursor-pointer items-center gap-2 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-[#F1F5F9] transition hover:scale-105"
              >
                <Crosshair className="h-3.5 w-3.5 text-[#FF5500]" />
                TRAVAR MIRA 3D (CLIQUE NA ARENA)
              </button>
              <button
                onClick={onQuickFireTest}
                className="hud-panel clip-tactical-sm cursor-pointer px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-[#00F0FF] hover:border-[#00F0FF]/60"
              >
                DISPARAR [TIRO]
              </button>
              <button
                onClick={onToggleAds}
                className={`clip-tactical-sm cursor-pointer px-3 py-1.5 text-xs font-bold uppercase tracking-wider transition ${
                  telemetry.isAds
                    ? 'hud-panel-cyan text-[#00F0FF]'
                    : 'hud-panel text-[#8A99AD] hover:text-[#F1F5F9]'
                }`}
              >
                MIRA ADS [V]
              </button>
              <button
                onClick={onTriggerInspect}
                className="hud-panel clip-tactical-sm cursor-pointer px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-[#8A99AD] hover:border-white/40 hover:text-[#F1F5F9]"
              >
                INSPECIONAR [F]
              </button>
            </div>
          ) : (
            <div className="hud-panel clip-tactical-sm px-3 py-1 text-[11px] font-semibold tracking-wider text-[#8A99AD]">
              <span className="text-[#10B981]">● MIRA 3D ATIVA</span> • [WASD] MOVER • [MOUSE]
              ATIRAR/MIRAR • [1-6] ARMAS • [R] RECARREGAR • [TAB] MENU/ONLINE/HUD
            </div>
          )}
        </div>

        {/* TOP-RIGHT: HUD Size Controls + Graphics 4K/FPS Monitor + Lighting Mode + Kill Feed */}
        <div
          className="flex flex-col items-end gap-2 origin-top-right transition-transform duration-150"
          style={{ zoom: hudScale }}
        >
          {/* Interactive Header Buttons */}
          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
            {/* Quick HUD Scale Adjuster (- / +) */}
            <div className="hud-panel clip-tactical-sm flex items-center gap-1 px-2 py-1 font-mono-telemetry text-[10px]">
              <button
                onClick={() => onChangeHudScale(Math.max(0.7, Number((hudScale - 0.1).toFixed(2))))}
                title="Diminuir tamanho das informações na tela (HUD)"
                className="cursor-pointer rounded p-0.5 text-[#8A99AD] hover:bg-white/10 hover:text-white"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <span className="px-1 font-bold text-[#00F0FF]" title="Tamanho da Interface HUD">
                HUD {Math.round(hudScale * 100)}%
              </span>
              <button
                onClick={() =>
                  onChangeHudScale(Math.min(1.35, Number((hudScale + 0.1).toFixed(2))))
                }
                title="Aumentar tamanho das informações na tela (HUD)"
                className="cursor-pointer rounded p-0.5 text-[#8A99AD] hover:bg-white/10 hover:text-white"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Quick Arena Lighting / Brightness Mode Toggle */}
            <button
              onClick={onCycleLightingMode}
              title="Alternar Iluminação da Arena (Holofotes / Dia Solar / Noturno)"
              className="hud-panel-amber clip-tactical-sm flex cursor-pointer items-center gap-1.5 px-2.5 py-1.5 font-mono-telemetry text-[11px] font-bold text-[#F1F5F9] transition hover:scale-105"
            >
              <Sun className="h-3.5 w-3.5 text-[#FF5500]" />
              <span>LUZ: {lightingLabel}</span>
            </button>

            {/* Live Resolution & FPS Badge */}
            <button
              onClick={() => onOpenArmory('graphics')}
              title="Alterar Qualidade Gráfica e Tamanho do HUD"
              className="hud-panel clip-tactical-sm flex cursor-pointer items-center gap-2 px-2.5 py-1.5 font-mono-telemetry text-[11px] transition hover:border-[#00F0FF]"
            >
              <Monitor className="h-3.5 w-3.5 text-[#00F0FF]" />
              <span className="font-bold text-[#F1F5F9]">
                {graphicsPreset.toUpperCase()}
              </span>
              <span
                className={`rounded px-1.5 py-0.2 text-[10px] font-bold ${
                  telemetry.fps >= 50
                    ? 'bg-[#10B981]/20 text-[#10B981]'
                    : telemetry.fps >= 30
                    ? 'bg-[#FF5500]/20 text-[#FF5500]'
                    : 'bg-[#FF1E42]/20 text-[#FF1E42]'
                }`}
              >
                {telemetry.fps} FPS
              </span>
            </button>

            {telemetry.streak >= 2 && (
              <div className="hud-panel-amber clip-tactical-sm flex items-center gap-1.5 px-3 py-1.5">
                <Award className="h-4 w-4 text-[#FF5500]" />
                <span className="font-display text-xs font-bold italic tracking-wider text-[#F1F5F9]">
                  {telemetry.streak}X
                </span>
              </div>
            )}

            <button
              onClick={onToggleMute}
              title={isMuted ? 'Ativar Áudio Tático' : 'Silenciar Áudio'}
              className="hud-panel clip-tactical-sm flex h-8 w-8 cursor-pointer items-center justify-center text-[#8A99AD] transition hover:border-[#00F0FF] hover:text-[#F1F5F9]"
            >
              {isMuted ? (
                <VolumeX className="h-4 w-4 text-[#FF1E42]" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#00F0FF]" />
              )}
            </button>

            <button
              onClick={() => onOpenArmory('arsenal')}
              className="hud-panel clip-tactical-sm flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-[#F1F5F9] transition hover:border-[#FF5500] hover:text-[#FF5500]"
            >
              <Sliders className="h-3.5 w-3.5 text-[#FF5500]" />
              MENU [TAB]
            </button>
          </div>

          {/* Live Kill Feed (Max 4 entries) */}
          <div className="flex flex-col items-end gap-1">
            {killFeed.slice(0, 4).map((entry) => (
              <div
                key={entry.id}
                className="hud-panel clip-tactical-sm flex items-center gap-2 px-3 py-1 text-xs"
              >
                {entry.killerName && (
                  <span className="font-bold text-[#10B981]">{entry.killerName}</span>
                )}
                <span className="font-mono-telemetry font-bold text-[#00F0FF]">
                  [{entry.weaponCode}]
                </span>
                {entry.isHeadshot ? (
                  <span className="rounded bg-[#FF5500]/20 px-1.5 py-0.2 font-mono-telemetry text-[10px] font-bold text-[#FF5500] border border-[#FF5500]/40">
                    ⌖ HEADSHOT
                  </span>
                ) : (
                  <span className="text-[#8A99AD]">▸</span>
                )}
                <span className="font-semibold uppercase tracking-wide text-[#F1F5F9]">
                  {entry.enemyName}
                </span>
                <span className="font-mono-telemetry text-[10px] text-[#8A99AD]">
                  ({entry.distanceMeters}m)
                </span>
                {entry.points > 0 && (
                  <span className="font-mono-telemetry font-bold text-[#10B981]">
                    +{entry.points}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ==================== BOTTOM ROW ==================== */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        {/* BOTTOM-LEFT: Bio-Monitor (Armor Shield + Health Integrity + Posture) */}
        <div
          className="hud-panel clip-tactical w-full max-w-sm p-4 origin-bottom-left transition-transform duration-150"
          style={{ zoom: hudScale }}
        >
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#8A99AD]">
            <span className="flex items-center gap-1.5">
              <Shield className="h-3.5 w-3.5 text-[#00F0FF]" />
              COLETE BALÍSTICO REATIVO
            </span>
            <span className="font-mono-telemetry text-sm text-[#00F0FF]">
              {Math.round(telemetry.armor)} / {telemetry.maxArmor}
            </span>
          </div>
          {/* Segmented Armor Bar */}
          <div className="mt-1.5 grid grid-cols-10 gap-1">
            {Array.from({ length: 10 }).map((_, idx) => {
              const threshold = (idx + 1) * 10;
              const active = telemetry.armor >= threshold - 5;
              return (
                <div
                  key={idx}
                  className="h-2 rounded-xs transition-all duration-150"
                  style={{
                    backgroundColor: active ? '#00F0FF' : 'rgba(255,255,255,0.08)',
                    boxShadow: active ? '0 0 8px rgba(0, 240, 255, 0.45)' : 'none',
                  }}
                />
              );
            })}
          </div>

          {/* Health Integrity */}
          <div className="mt-3 flex items-baseline justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#8A99AD]">
              <Heart
                className={`h-3.5 w-3.5 ${
                  isLowHp ? 'text-[#FF1E42] animate-ping' : 'text-[#10B981]'
                }`}
              />
              INTEGRIDADE VITAL
            </span>
            <span
              data-testid="player-health"
              className={`font-mono-telemetry text-3xl font-bold leading-none ${
                isLowHp ? 'text-[#FF1E42] animate-pulse-fast' : 'text-[#F1F5F9]'
              }`}
            >
              {Math.max(0, Math.round(telemetry.hp))}
              <span className="ml-1 text-xs font-normal text-[#8A99AD]">HP</span>
            </span>
          </div>

          <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-xs bg-white/10">
            <div
              className="h-full transition-all duration-150"
              style={{
                width: `${Math.max(0, Math.min(100, (telemetry.hp / telemetry.maxHp) * 100))}%`,
                backgroundColor: isLowHp ? '#FF1E42' : '#10B981',
                boxShadow: isLowHp ? '0 0 12px #FF1E42' : '0 0 10px rgba(16, 185, 129, 0.5)',
              }}
            />
          </div>

          {/* Stamina & Posture Footer */}
          <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2 text-[11px]">
            <div className="flex items-center gap-2">
              <span className="rounded bg-white/10 px-2 py-0.5 font-mono-telemetry font-bold text-[#F1F5F9]">
                {telemetry.isCrouching
                  ? 'AGACHADO [C]'
                  : telemetry.isSprinting
                  ? 'SPRINT TÁTICO [SHIFT]'
                  : 'EM COMBATE'}
              </span>
              {telemetry.isAds && (
                <span className="rounded bg-[#00F0FF]/20 px-2 py-0.5 font-mono-telemetry font-bold text-[#00F0FF]">
                  MIRA ÓPTICA (ADS)
                </span>
              )}
              {(networkStatus === 'connected_host' || networkStatus === 'connected_peer') && (
                <span className="rounded bg-[#10B981]/20 px-1.5 py-0.5 font-mono-telemetry text-[10px] font-bold text-[#10B981]">
                  ONLINE ATIVO
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[#8A99AD]">
              <Zap className="h-3 w-3 text-[#FF5500]" />
              <span className="font-mono-telemetry">{Math.round(telemetry.stamina)}%</span>
            </div>
          </div>
        </div>

        {/* BOTTOM-RIGHT: Active Weapon Telemetry + 6-Slot Quick-Switch Arsenal Dock */}
        <div
          className="flex flex-col items-end gap-2.5 origin-bottom-right transition-transform duration-150"
          style={{ zoom: hudScale }}
        >
          {/* Active Weapon Ballistic Readout Card */}
          <div className="hud-panel clip-tactical w-full max-w-md p-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className="rounded px-1.5 py-0.5 font-mono-telemetry text-[10px] font-bold uppercase"
                    style={{
                      backgroundColor: `${activeSpec.accentColor}22`,
                      color: activeSpec.accentColor,
                      border: `1px solid ${activeSpec.accentColor}66`,
                    }}
                  >
                    SLOT [{activeSpec.slot}] • {activeSpec.fireMode}
                  </span>
                  <span className="font-mono-telemetry text-[11px] text-[#8A99AD]">
                    {activeSpec.caliber}
                  </span>
                </div>
                <h2 className="font-display mt-1 text-xl font-bold uppercase italic tracking-wider text-[#F1F5F9]">
                  {activeSpec.code} <span className="text-[#8A99AD]">//</span> {activeSpec.name}
                </h2>
              </div>

              {/* Magazine / Reserve Counter */}
              <div className="text-right">
                <div className="flex items-baseline justify-end gap-1.5">
                  <span
                    className={`font-mono-telemetry text-4xl font-bold leading-none ${
                      isLowAmmo ? 'text-[#FF1E42] animate-pulse-fast' : 'text-[#F1F5F9]'
                    }`}
                  >
                    {String(activeRuntime.mag).padStart(2, '0')}
                  </span>
                  <span className="font-mono-telemetry text-lg text-[#8A99AD]">
                    / {String(activeRuntime.reserve).padStart(3, '0')}
                  </span>
                </div>
                <div className="font-mono-telemetry mt-0.5 text-[10px] uppercase tracking-widest text-[#8A99AD]">
                  {telemetry.isReloading
                    ? 'INSERINDO CARREGADOR...'
                    : isLowAmmo
                    ? 'ALERTA: MUNIÇÃO BAIXA [R]'
                    : 'PRONTO PARA DISPARO'}
                </div>
              </div>
            </div>

            {/* Visual Magazine Bullet Pips */}
            <div className="mt-2.5 flex h-2.5 w-full items-center gap-0.5 overflow-hidden rounded-xs bg-black/40 p-0.5">
              {Array.from({ length: activeSpec.magSize }).map((_, idx) => {
                const filled = idx < activeRuntime.mag;
                return (
                  <div
                    key={idx}
                    className="h-full flex-1 rounded-[1px] transition-all duration-75"
                    style={{
                      backgroundColor: filled
                        ? isLowAmmo
                          ? '#FF1E42'
                          : activeSpec.accentColor
                        : 'rgba(255,255,255,0.07)',
                    }}
                  />
                );
              })}
            </div>

            {/* Quick weapon telemetry & reload button */}
            <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2 text-[11px]">
              <div className="font-mono-telemetry flex items-center gap-3 text-[#8A99AD]">
                <span>
                  DANO:{' '}
                  <strong className="text-[#F1F5F9]">
                    {activeSpec.pellets > 1
                      ? `${activeSpec.damage}×${activeSpec.pellets}`
                      : activeSpec.damage}
                  </strong>
                </span>
                <span>•</span>
                <span>
                  CRÍTICO: <strong className="text-[#FF5500]">{activeSpec.headshotMultiplier}x</strong>
                </span>
                <span>•</span>
                <span>
                  RPM: <strong className="text-[#00F0FF]">{activeSpec.rpm}</strong>
                </span>
              </div>

              <button
                onClick={onTriggerReload}
                className="pointer-events-auto flex cursor-pointer items-center gap-1 rounded bg-white/10 px-2 py-0.5 font-mono-telemetry text-[10px] font-bold text-[#F1F5F9] transition hover:bg-[#FF5500] hover:text-black"
              >
                <RotateCcw className="h-3 w-3" />
                RECARREGAR [R]
              </button>
            </div>
          </div>

          {/* 6-Slot Quick-Switch Arsenal Dock */}
          <div className="pointer-events-auto grid w-full max-w-md grid-cols-6 gap-1.5">
            {WEAPON_ORDER.map((wId) => {
              const spec = WEAPONS_CATALOG[wId];
              const rt = telemetry.weaponsState[wId];
              const isSelected = telemetry.activeWeapon === wId;

              return (
                <button
                  key={wId}
                  onClick={() => onSelectWeapon(wId)}
                  className={`clip-tactical-sm flex cursor-pointer flex-col justify-between p-2 text-left transition-all ${
                    isSelected
                      ? 'hud-panel-amber -translate-y-1'
                      : 'hud-panel opacity-75 hover:opacity-100 hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`font-mono-telemetry text-[10px] font-bold ${
                        isSelected ? 'text-[#FF5500]' : 'text-[#8A99AD]'
                      }`}
                    >
                      [{spec.slot}]
                    </span>
                    <Target
                      className={`h-3 w-3 ${
                        isSelected ? 'text-[#FF5500]' : 'text-[#4B586B]'
                      }`}
                    />
                  </div>
                  <div className="font-display mt-1 truncate text-xs font-bold uppercase tracking-wide text-[#F1F5F9]">
                    {spec.code}
                  </div>
                  <div className="font-mono-telemetry mt-0.5 flex items-center justify-between text-[10px] text-[#8A99AD]">
                    <span>{spec.fireMode}</span>
                    <span className={rt.mag === 0 ? 'text-[#FF1E42]' : 'text-[#F1F5F9]'}>
                      {rt.mag}/{rt.reserve}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
