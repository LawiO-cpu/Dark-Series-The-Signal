import type { ExplorationSceneDef } from '../../types/exploration';
import type { HiddenInkDecal } from '../../data/immersiveSystems';

interface EnvironmentLightingProps {
  scene: ExplorationSceneDef;
  flashlightOn: boolean;
  aimWorld: { x: number; y: number };
  lampOrigin: { x: number; y: number };
  beamDeg: number;
  playerX: number;
  playerScreenY: number;
  radioSignalNear866: boolean;
  hiddenInkDecals: HiddenInkDecal[];
  reducedMotion: boolean;
}

export function EnvironmentLighting({
  scene,
  flashlightOn,
  aimWorld,
  lampOrigin,
  beamDeg,
  playerX,
  playerScreenY,
  radioSignalNear866,
  hiddenInkDecals,
  reducedMotion,
}: EnvironmentLightingProps) {
  return (
    <>
      {/* Wet asphalt specular sheen / ground horizon atmosphere */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[31%] bg-gradient-to-t from-[#04060a]/95 via-[#070b11]/62 to-transparent"
      />
      <div
        aria-hidden="true"
        style={{ top: `${scene.groundHorizonPct - 6}%` }}
        className={`pointer-events-none absolute -inset-x-8 z-10 h-16 bg-gradient-to-r from-transparent via-[#9ee0d8]/10 to-transparent blur-xl ${
          reducedMotion ? '' : 'stage-fog-drift'
        }`}
      />
      <div
        aria-hidden="true"
        style={{ top: `${scene.groundHorizonPct}%` }}
        className="pointer-events-none absolute inset-x-0 z-10 h-px bg-gradient-to-r from-transparent via-[#d99b43]/32 to-transparent"
      />

      {/* Scene lighting zones + wet road reflections + 86.6 MHz radio interference flicker */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {scene.lightingZones.map((lz) => {
          const boost = lz.radioReactive && radioSignalNear866 ? 1.38 : 1;
          const op = Math.min(0.65, lz.intensity * boost);
          return (
            <div key={lz.id}>
              <div
                style={{
                  left: `${lz.x}%`,
                  top: `${lz.y}%`,
                  width: `${lz.radiusPx * 2}px`,
                  height: `${lz.radiusPx * 2}px`,
                  background: `radial-gradient(circle, rgba(${lz.colorRgba}, ${op.toFixed(
                    2
                  )}) 0%, rgba(${lz.colorRgba}, ${(op * 0.28).toFixed(2)}) 45%, transparent 74%)`,
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full mix-blend-screen ${
                  lz.flicker && radioSignalNear866 && !reducedMotion ? 'animate-pulse' : ''
                }`}
              />
              {lz.floorReflection && (
                <div
                  style={{
                    left: `${lz.x}%`,
                    top: `${scene.groundHorizonPct + 7}%`,
                    width: `${Math.round(lz.radiusPx * 0.9)}px`,
                    height: '26px',
                    background: `radial-gradient(ellipse, rgba(${lz.colorRgba}, ${(op * 0.65).toFixed(
                      2
                    )}) 0%, transparent 72%)`,
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 blur-sm"
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Hidden-Ink Ultraviolet / Flashlight Decals (strictly revealed inside flashlight pool) */}
      {flashlightOn && hiddenInkDecals.length > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-15"
          style={{
            clipPath: `circle(165px at ${aimWorld.x.toFixed(1)}% ${aimWorld.y.toFixed(1)}%)`,
          }}
        >
          {hiddenInkDecals.map((d, i) => (
            <div
              key={`${scene.episodeId}_ink_${i}`}
              style={{ left: `${d.x}%`, top: `${d.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 -rotate-3 text-center font-mono select-none"
            >
              <span className="block text-sm font-bold tracking-[0.22em] text-[#9ff3ea] drop-shadow-[0_0_10px_rgba(91,164,164,0.95)]">
                {d.glyph}
              </span>
              <span className="block text-[10px] tracking-widest text-[#f7dfad]/90">
                [{d.caption}]
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Dynamic Directional Brass Flashlight Cone + Darkness Veil */}
      {flashlightOn && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-15">
          <div
            className="absolute inset-0"
            style={{
              background: `radial-gradient(circle 200px at ${aimWorld.x.toFixed(1)}% ${aimWorld.y.toFixed(
                1
              )}%, rgba(247,223,173,0.14) 0%, rgba(7,9,13,0.48) 55%, rgba(4,6,10,0.86) 100%)`,
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background: `radial-gradient(ellipse 115px 50px at ${playerX.toFixed(1)}% ${(playerScreenY + 1).toFixed(
                1
              )}%, rgba(234,184,103,0.18) 0%, transparent 72%)`,
            }}
          />
          <div
            className="absolute inset-0 mix-blend-screen"
            style={{
              background: `conic-gradient(from ${(beamDeg - 16).toFixed(1)}deg at ${lampOrigin.x.toFixed(
                1
              )}% ${lampOrigin.y.toFixed(
                1
              )}%, rgba(247,223,173,0) 0deg, rgba(247,223,173,0.24) 16deg, rgba(247,223,173,0) 32deg)`,
              maskImage: `radial-gradient(circle 460px at ${lampOrigin.x.toFixed(1)}% ${lampOrigin.y.toFixed(
                1
              )}%, black 0%, rgba(0,0,0,0.5) 55%, transparent 100%)`,
              WebkitMaskImage: `radial-gradient(circle 460px at ${lampOrigin.x.toFixed(1)}% ${lampOrigin.y.toFixed(
                1
              )}%, black 0%, rgba(0,0,0,0.5) 55%, transparent 100%)`,
            }}
          />
          <div
            style={{ left: `${aimWorld.x.toFixed(2)}%`, top: `${aimWorld.y.toFixed(2)}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2"
          >
            <div className="relative h-7 w-7 rounded-full border border-[#f7dfad]/35 shadow-[0_0_16px_rgba(247,223,173,0.22)]">
              <span className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#f7dfad]/75" />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

interface ForegroundOcclusionProps {
  scene: ExplorationSceneDef;
  scrollT: number;
  reducedMotion: boolean;
}

export function ForegroundOcclusionLayer({
  scene,
  scrollT,
  reducedMotion,
}: ForegroundOcclusionProps) {
  const fgWidthPct = Math.round(scene.worldWidthPct * 1.16);
  const fgMaxPan = ((fgWidthPct - 100) / fgWidthPct) * 100;
  const fgPan = reducedMotion ? -fgMaxPan * 0.5 : -scrollT * fgMaxPan;
  const occluders = scene.props.filter((p) => p.layer === 'fg' && p.occlusion);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-28 overflow-hidden">
      <div
        className="relative h-full will-change-transform"
        style={{
          width: `${fgWidthPct}%`,
          transform: `translate3d(${fgPan.toFixed(2)}%, 0, 0)`,
          transition: reducedMotion ? 'none' : 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <svg viewBox="0 0 1280 720" preserveAspectRatio="none" className="h-full w-full opacity-78">
          {scene.archetype === 'forest' && (
            <g fill="#04070a">
              <path d="M0 0 L92 0 L52 155 L96 184 L38 380 L72 410 L24 585 L0 655 Z" />
              <path d="M1280 0 L1180 0 L1224 185 L1176 218 L1242 425 L1204 452 L1260 610 L1280 680 Z" />
              <path d="M0 686 Q340 656 640 686 Q940 706 1280 676 L1280 720 L0 720 Z" />
            </g>
          )}
          {(scene.archetype === 'bunker' || scene.archetype === 'cave' || scene.archetype === 'powerplant') && (
            <g fill="#040609">
              <rect x="0" y="0" width="38" height="720" />
              <rect x="1242" y="0" width="38" height="720" />
              <path d="M0 0 L130 0 L38 92 Z" opacity="0.85" />
              <path d="M1280 0 L1150 0 L1242 92 Z" opacity="0.85" />
              <rect x="0" y="690" width="1280" height="30" />
            </g>
          )}
          {(scene.archetype === 'residential' || scene.archetype === 'hq' || scene.archetype === 'arcade') && (
            <g fill="#04060a">
              <rect x="0" y="0" width="40" height="720" opacity="0.88" />
              <rect x="1240" y="0" width="40" height="720" opacity="0.88" />
              <rect x="0" y="690" width="1280" height="30" opacity="0.92" />
            </g>
          )}
          {occluders.map((p) => {
            const x = (p.x / 100) * 1280;
            if (p.kind === 'pine_trunk') {
              return (
                <path
                  key={p.id}
                  d={`M${x - 16} 720 L${x - 11} 120 L${x + 11} 120 L${x + 17} 720 Z`}
                  fill="#04070a"
                  opacity="0.72"
                />
              );
            }
            return (
              <rect
                key={p.id}
                x={x - 14}
                y={0}
                width={28}
                height={720}
                fill="#040609"
                opacity="0.65"
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
}
