import React from 'react';
import { PlayerHudTelemetry, WEAPONS_CATALOG } from '../types/game';

interface DynamicCrosshairProps {
  telemetry: PlayerHudTelemetry;
}

export const DynamicCrosshair: React.FC<DynamicCrosshairProps> = ({ telemetry }) => {
  const weapon = WEAPONS_CATALOG[telemetry.activeWeapon];
  const gap = Math.max(4, Math.min(54, telemetry.currentSpreadPx));
  const zoom = weapon.scopeZoom || (telemetry.activeWeapon === 'sniper' ? 3.5 : 0);
  const isScoped = zoom > 0 && telemetry.isAds && !telemetry.isReloading;
  const scopeColor = telemetry.activeWeapon === 'parafal' ? '#e7d5b4' : '#00F0FF';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center overflow-hidden">
      {/* Sniper Full-Screen Ballistic Scope Overlay when ADS */}
      {isScoped && (
        <div className="absolute inset-0 flex items-center justify-center" data-testid={`${telemetry.activeWeapon}-scope`} role="img" aria-label={`Luneta ${weapon.code} ${zoom}x`}>
          {/* Darkened peripheral lens vignette */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at center, transparent 27%, rgba(5, 8, 12, 0.72) 33%, rgba(4, 6, 9, 0.96) 44%)',
            }}
          />
          {/* Scope Outer Ring */}
          <div className="relative rounded-full border-2" style={{ height: 'min(62vh, 86vw)', width: 'min(62vh, 86vw)', borderColor: scopeColor, boxShadow: 'inset 0 0 45px rgba(0,0,0,0.42), 0 0 0 6px rgba(10,13,16,0.9)' }}>
            {/* Crosshair stadia lines */}
            <div className="absolute left-0 right-0 top-1/2 h-[1px] -translate-y-1/2 opacity-70" style={{ backgroundColor: scopeColor }} />
            <div className="absolute bottom-0 top-0 left-1/2 w-[1px] -translate-x-1/2 opacity-70" style={{ backgroundColor: scopeColor }} />

            {/* Rangefinder mil-dots */}
            {[-120, -80, -40, 40, 80, 120].map((offset) => (
              <React.Fragment key={offset}>
                <div
                  className="absolute top-1/2 h-2 w-[1px] -translate-y-1/2 bg-[#00F0FF]"
                  style={{ left: `calc(50% + ${offset}px)`, backgroundColor: scopeColor }}
                />
                <div
                  className="absolute left-1/2 h-[1px] w-2 -translate-x-1/2 bg-[#00F0FF]"
                  style={{ top: `calc(50% + ${offset}px)`, backgroundColor: scopeColor }}
                />
              </React.Fragment>
            ))}

            {/* Scope Telemetry Readouts */}
            <div className="font-mono-telemetry absolute left-6 top-1/2 -translate-y-8 text-[10px] tracking-wider" style={{ color: scopeColor }}>
              <div>ZOOM {zoom.toFixed(1)}X</div>
              <div className="text-[#9fa6ad]">{telemetry.activeWeapon === 'parafal' ? 'PARAFAL' : 'PRECISÃO'}</div>
            </div>
            <div className="font-mono-telemetry absolute right-6 top-1/2 -translate-y-8 text-right text-[11px] tracking-widest text-[#00F0FF]">
              <div>
                DIST: {telemetry.targetDistanceMeters ? `${telemetry.targetDistanceMeters}M` : '---'}
              </div>
              <div style={{ color: scopeColor }}>CRÍTICO: {weapon.headshotMultiplier}X</div>
            </div>
          </div>
        </div>
      )}

      {/* Standard / Shotgun / Dynamic Reticle */}
      {!isScoped && (
        <div className="relative flex items-center justify-center">
          {/* Shotgun Circular Spread Ring */}
          {telemetry.activeWeapon === 'shotgun' ? (
            <div
              className="rounded-full border border-[#FF5500]/80 transition-all duration-75"
              style={{
                width: `${Math.max(36, gap * 2.4)}px`,
                height: `${Math.max(36, gap * 2.4)}px`,
                boxShadow: '0 0 12px rgba(255, 85, 0, 0.25)',
              }}
            >
              {/* 4 Corner ticks on shotgun circle */}
              <div className="absolute -top-1 left-1/2 h-2 w-[2px] -translate-x-1/2 bg-[#F1F5F9]" />
              <div className="absolute -bottom-1 left-1/2 h-2 w-[2px] -translate-x-1/2 bg-[#F1F5F9]" />
              <div className="absolute -left-1 top-1/2 h-[2px] w-2 -translate-y-1/2 bg-[#F1F5F9]" />
              <div className="absolute -right-1 top-1/2 h-[2px] w-2 -translate-y-1/2 bg-[#F1F5F9]" />
            </div>
          ) : (
            <>
              {/* Top Tick */}
              <div
                className="absolute w-[2px] bg-[#F1F5F9] shadow-[0_0_4px_#000]"
                style={{
                  height: telemetry.activeWeapon === 'pistol' ? '7px' : '11px',
                  transform: `translateY(-${gap + 6}px)`,
                  backgroundColor: telemetry.isAds ? weapon.accentColor : '#F1F5F9',
                }}
              />
              {/* Bottom Tick */}
              <div
                className="absolute w-[2px] bg-[#F1F5F9] shadow-[0_0_4px_#000]"
                style={{
                  height: telemetry.activeWeapon === 'pistol' ? '7px' : '11px',
                  transform: `translateY(${gap + 6}px)`,
                  backgroundColor: telemetry.isAds ? weapon.accentColor : '#F1F5F9',
                }}
              />
              {/* Left Tick */}
              <div
                className="absolute h-[2px] bg-[#F1F5F9] shadow-[0_0_4px_#000]"
                style={{
                  width: telemetry.activeWeapon === 'pistol' ? '8px' : '11px',
                  transform: `translateX(-${gap + 6}px)`,
                  backgroundColor: telemetry.isAds ? weapon.accentColor : '#F1F5F9',
                }}
              />
              {/* Right Tick */}
              <div
                className="absolute h-[2px] bg-[#F1F5F9] shadow-[0_0_4px_#000]"
                style={{
                  width: telemetry.activeWeapon === 'pistol' ? '8px' : '11px',
                  transform: `translateX(${gap + 6}px)`,
                  backgroundColor: telemetry.isAds ? weapon.accentColor : '#F1F5F9',
                }}
              />
            </>
          )}

          {/* Center Precision Dot */}
          <div
            className="h-1.5 w-1.5 rounded-full shadow-[0_0_6px_#000]"
            style={{
              backgroundColor: telemetry.targetIsAlly ? '#70b9ed' : telemetry.targetName ? '#FF1E42' : weapon.accentColor,
            }}
          />
        </div>
      )}

      {/* Hitmarker Feedback Overlay (Hit / Headshot / Kill) */}
      {telemetry.hitmarkerState !== 'none' && (
        <div className="absolute flex items-center justify-center">
          <div
            className="relative h-8 w-8 transition-transform duration-75"
            style={{
              transform:
                telemetry.hitmarkerState === 'headshot' || telemetry.hitmarkerState === 'kill'
                  ? 'scale(1.28)'
                  : 'scale(1.0)',
            }}
          >
            {/* 4 Diagonal Hitmarker Bars */}
            {[45, 135, 225, 315].map((deg) => (
              <div
                key={deg}
                className="absolute left-1/2 top-1/2 h-3 w-[2.5px] -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{
                  transform: ` rotate(${deg}deg) translateY(-10px)`,
                  backgroundColor:
                    telemetry.hitmarkerState === 'headshot'
                      ? '#FF5500'
                      : telemetry.hitmarkerState === 'kill'
                      ? '#FF1E42'
                      : '#F1F5F9',
                  boxShadow:
                    telemetry.hitmarkerState === 'headshot'
                      ? '0 0 10px #FF5500'
                      : telemetry.hitmarkerState === 'kill'
                      ? '0 0 10px #FF1E42'
                      : '0 0 4px #000',
                }}
              />
            ))}
          </div>
          {telemetry.hitmarkerState === 'headshot' && (
            <span className="font-display absolute -top-8 whitespace-nowrap text-[11px] font-bold tracking-widest text-[#FF5500] drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
              ⌖ CRÍTICO HEADSHOT!
            </span>
          )}
        </div>
      )}

      {/* Reloading Radial Progress Indicator around Center */}
      {telemetry.isReloading && (
        <div className="absolute flex flex-col items-center justify-center">
          <svg className="h-16 w-16 -rotate-90">
            <circle
              cx="32"
              cy="32"
              r="24"
              fill="none"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="3"
            />
            <circle
              cx="32"
              cy="32"
              r="24"
              fill="none"
              stroke="#FF5500"
              strokeWidth="3.5"
              strokeDasharray={2 * Math.PI * 24}
              strokeDashoffset={2 * Math.PI * 24 * (1 - telemetry.reloadProgress)}
              strokeLinecap="round"
            />
          </svg>
          <span className="font-mono-telemetry mt-14 rounded bg-[#090B0E]/85 px-2 py-0.5 text-[10px] font-bold tracking-widest text-[#FF5500] border border-[#FF5500]/40">
            RECARREGANDO {Math.round(telemetry.reloadProgress * 100)}%
          </span>
        </div>
      )}

      {/* Target Acquisition Telemetry under Crosshair */}
      {telemetry.targetName && !telemetry.isReloading && (
        <div className="absolute mt-20 flex flex-col items-center">
          <div className="flex items-center gap-2 rounded bg-[#090B0E]/80 px-2.5 py-0.5 border border-[#FF1E42]/45">
            <span className="h-1.5 w-1.5 rounded-full bg-[#FF1E42] animate-ping" />
            <span className="font-display text-[11px] font-bold tracking-wider text-[#F1F5F9]">
              {telemetry.targetName}
            </span>
            {telemetry.targetDistanceMeters !== null && (
              <span className="font-mono-telemetry text-[10px] text-[#00F0FF]">
                {telemetry.targetDistanceMeters}m
              </span>
            )}
          </div>
          {telemetry.targetHpRatio !== null && (
            <div className="mt-1 h-1 w-28 overflow-hidden rounded-full bg-[#12161D] border border-white/10">
              <div
                className="h-full bg-gradient-to-r from-[#FF1E42] to-[#FF5500] transition-all duration-75"
                style={{ width: `${Math.max(0, Math.min(100, telemetry.targetHpRatio * 100))}%` }}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
