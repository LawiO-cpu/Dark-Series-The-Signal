import type { Hotspot } from '../../types/game';
import type { SceneExitDef } from '../../types/exploration';
import type { AmbientPropDef } from '../../data/environmentConfig';
import { ArrowLeft, ArrowRight, DoorOpen } from 'lucide-react';

function HotspotGlyph({ category, done }: { category: string; done: boolean }) {
  if (done) {
    return (
      <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M3.5 8.5L6.5 11.5L12.5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  switch (category) {
    case 'SIGNAL':
      return (
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="10" r="1.6" fill="currentColor" />
          <path d="M5 7.5A4.2 4.2 0 0 1 11 7.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M2.8 5.2A7.2 7.2 0 0 1 13.2 5.2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    case 'ITEM':
      return (
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="5.5" cy="8" r="2.6" stroke="currentColor" strokeWidth="1.4" />
          <path d="M8 8H13.5M11.5 8V10.5M13.5 8V10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'TIMELINE':
      return (
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="5" stroke="currentColor" strokeWidth="1.4" />
          <path d="M8 5V8.2L10.3 9.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M8 2.5L13.5 8L8 13.5L2.5 8Z" stroke="currentColor" strokeWidth="1.4" />
          <circle cx="8" cy="8" r="1.5" fill="currentColor" />
        </svg>
      );
  }
}

interface HotspotMarkerProps {
  hotspot: Hotspot;
  index: number;
  x: number;
  y: number;
  done: boolean;
  needsLamp: boolean;
  isNear: boolean;
  isSpotlit: boolean;
  beamIlluminates: boolean;
  pulseActive: boolean;
  dialogueActive: boolean;
  reducedMotion: boolean;
  interactGlyph?: string;
  lampGlyph?: string;
  onClick: () => void;
}

export function HotspotMarker({
  hotspot,
  index,
  x,
  y,
  done,
  needsLamp,
  isNear,
  isSpotlit,
  beamIlluminates,
  pulseActive,
  dialogueActive,
  reducedMotion,
  interactGlyph = 'E',
  lampGlyph = 'F',
  onClick,
}: HotspotMarkerProps) {
  const fullLabel = needsLamp ? 'Faint mark (Lamp)' : hotspot.label;
  // Diegetic exploration rule: keep labels hidden until player approaches, shines beam, pulses radar, or hovers
  const showLabel =
    isNear || isSpotlit || (pulseActive && !done) || (beamIlluminates && !done);
  const canRemoteBeam = y <= 56 && beamIlluminates && !isNear && !done;
  const interactionState = done
    ? 'completed'
    : needsLamp && !beamIlluminates
    ? 'needs-lamp'
    : isNear
    ? 'reachable'
    : canRemoteBeam
    ? 'remote-beam'
    : 'undiscovered';

  return (
    <button
      type="button"
      onClick={onClick}
      data-interaction-state={interactionState}
      style={{ left: `${x}%`, top: `${y}%` }}
      aria-label={
        done
          ? `${fullLabel} (inspected)`
          : needsLamp && !beamIlluminates
          ? `${fullLabel} — turn on lamp (${lampGlyph})`
          : isNear
          ? `${fullLabel} — press ${interactGlyph} to inspect`
          : fullLabel
      }
      className={`group absolute -translate-x-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f2cb7e]/90 focus-visible:ring-offset-1 focus-visible:ring-offset-[#05070b] ${
        isSpotlit || isNear ? 'z-25 scale-110' : done ? 'z-10' : 'z-15'
      } ${dialogueActive && done && !isSpotlit ? 'opacity-30' : ''}`}
    >
      {((pulseActive && !done) || isSpotlit) && (
        <span aria-hidden="true" className="pulse-ring pointer-events-none absolute inset-0 rounded-full border border-[#eab867]" />
      )}

      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0.5 rounded-full border border-dashed transition-all duration-300 ${
          !reducedMotion && (isSpotlit || isNear || beamIlluminates) ? 'stage-reticle-spin' : ''
        } ${
          isSpotlit
            ? 'border-[#70d6d1]/95 opacity-100'
            : isNear
            ? 'border-[#eab867]/95 opacity-100'
            : done
            ? 'border-[#4b7259]/40 opacity-45'
            : needsLamp && !beamIlluminates
            ? 'border-[#3e4c5e]/25 opacity-25 group-hover:opacity-75'
            : beamIlluminates
            ? 'border-[#f7dfad]/90 opacity-100'
            : 'border-[#d99b43]/55 opacity-68 group-hover:border-[#eab867] group-hover:opacity-100'
        }`}
      />

      {(isNear || isSpotlit) && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 border border-[#f2cb7e]/50"
          style={{
            clipPath:
              'polygon(0 0, 26% 0, 26% 8%, 8% 8%, 8% 26%, 0 26%, 0 100%, 26% 100%, 26% 92%, 8% 92%, 8% 74%, 0 74%, 100% 74%, 92% 74%, 92% 92%, 74% 92%, 74% 100%, 100% 100%, 100% 26%, 92% 26%, 92% 8%, 74% 8%, 74% 0, 100% 0)',
          }}
        />
      )}

      <span
        className={`relative flex h-6.5 w-6.5 items-center justify-center rounded-full border backdrop-blur-none transition-all duration-200 ${
          isSpotlit
            ? 'border-[#7ae6db] bg-[#092226]/95 text-[#d6fbf5] shadow-[0_0_16px_rgba(122,230,219,0.55)]'
            : isNear
            ? 'border-[#f2cb7e] bg-[#1a1308]/95 text-[#fff2d4] shadow-[0_0_16px_rgba(242,203,126,0.55)]'
            : done
            ? 'border-[#3a5443]/80 bg-[#0c1711]/85 text-[#8fc7a4]'
            : needsLamp && !beamIlluminates
            ? 'border-[#2c3a4c]/50 bg-[#070a10]/50 text-[#738498]/80 opacity-50 group-hover:opacity-95'
            : beamIlluminates
            ? 'border-[#f7e1b2] bg-[#1d1509]/92 text-[#fff3ce] shadow-[0_0_14px_rgba(247,225,178,0.48)]'
            : 'border-[#f2cb7e]/72 bg-[#090e16]/84 text-[#f7e1b2] shadow-[0_4px_12px_rgba(0,0,0,0.75)] group-hover:scale-110'
        }`}
      >
        <HotspotGlyph category={hotspot.timelineId ? 'TIMELINE' : hotspot.category} done={done} />
      </span>

      <span
        className={`pointer-events-none absolute bottom-full mb-1.5 flex items-center gap-1.5 whitespace-nowrap border px-2.5 py-1 font-sans text-[11px] font-medium shadow-[0_8px_22px_rgba(0,0,0,0.88)] backdrop-blur-none transition-all duration-150 ${
          x >= 76 ? 'right-0 translate-x-1' : x <= 20 ? 'left-0 -translate-x-1' : ''
        } ${
          showLabel
            ? 'opacity-100 translate-y-0'
            : 'opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 group-focus-visible:opacity-100 group-focus-visible:translate-y-0'
        } ${
          isSpotlit
            ? 'border-[#7ae6db] bg-[#082024]/96 text-[#d6fbf5]'
            : isNear
            ? 'border-[#f2cb7e] bg-[#1a1308]/96 text-[#fff2d4]'
            : done
            ? 'border-[#3a5443] bg-[#0d1812]/94 text-[#9ecbb0]'
            : 'border-[#d99b43]/85 bg-[#090e16]/94 text-[#f7e1b2]'
        }`}
      >
        {isNear && !done && !(needsLamp && !beamIlluminates) ? (
          <span className="border border-[#f2cb7e]/85 bg-[#f2cb7e]/20 px-1 font-mono text-[9px] font-bold text-[#fff2d4]">
            {interactGlyph}
          </span>
        ) : needsLamp && !beamIlluminates ? (
          <span className="border border-[#64748b]/70 bg-[#0f172a]/90 px-1 font-mono text-[8px] font-semibold text-[#cbd5e1]">
            {lampGlyph}
          </span>
        ) : canRemoteBeam ? (
          <span className="border border-[#7ae6db]/65 bg-[#7ae6db]/15 px-1 font-mono text-[8px] font-semibold text-[#b3f5ed]">
            BEAM
          </span>
        ) : done ? (
          <span className="border border-[#3a5443]/80 bg-[#12261a]/90 px-1 font-mono text-[8px] font-semibold text-[#8fc7a4]">
            ✓
          </span>
        ) : null}
        <span className="sr-only">Clue {index + 1}: </span>
        <span>{fullLabel}</span>
      </span>
    </button>
  );
}

interface AmbientPropBeaconProps {
  prop: AmbientPropDef;
  x: number;
  y: number;
  toggledOn: boolean;
  isNear: boolean;
  beamLit: boolean;
  interactGlyph?: string;
  onClick: () => void;
}

export function AmbientPropBeacon({
  prop,
  x,
  y,
  toggledOn,
  isNear,
  beamLit,
  interactGlyph = 'E',
  onClick,
}: AmbientPropBeaconProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-interaction-state={isNear ? 'reachable' : toggledOn ? 'active' : 'undiscovered'}
      style={{ left: `${x}%`, top: `${y}%` }}
      aria-label={isNear ? `Inspect ${prop.label} (${interactGlyph})` : `Inspect ${prop.label}`}
      className="group absolute z-15 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#70d6d1]/90 focus-visible:ring-offset-1 focus-visible:ring-offset-[#05070b]"
    >
      <span
        className={`h-2.5 w-2.5 rotate-45 border transition-all duration-200 ${
          isNear
            ? 'scale-125 border-[#70d6d1] bg-[#70d6d1]/40 shadow-[0_0_12px_rgba(112,214,209,0.7)]'
            : toggledOn
            ? 'border-[#eab867] bg-[#eab867]/35 shadow-[0_0_10px_rgba(234,184,103,0.45)]'
            : beamLit
            ? 'scale-110 border-[#70c7c4] bg-[#70c7c4]/30'
            : 'border-[#70c7c4]/55 bg-[#090d14]/75 opacity-60 group-hover:scale-125 group-hover:opacity-100'
        }`}
      />
      <span
        className={`pointer-events-none absolute bottom-full mb-1 flex items-center gap-1.5 whitespace-nowrap border px-2 py-0.5 font-sans text-[11px] shadow-lg backdrop-blur-none transition-all duration-150 ${
          x >= 76 ? 'right-0' : x <= 20 ? 'left-0' : ''
        } ${
          isNear
            ? 'opacity-100 translate-y-0 border-[#70c7c4] bg-[#0a1d20]/95 text-[#d2faf5]'
            : 'opacity-0 translate-y-1 border-[#2c3849]/90 bg-[#070a0f]/92 text-[#cbd5e1] group-hover:opacity-100 group-hover:translate-y-0 group-focus-visible:opacity-100'
        }`}
      >
        {isNear && (
          <span className="border border-[#70c7c4]/70 px-1 font-mono text-[9px] font-bold">
            {interactGlyph}
          </span>
        )}
        <span>{prop.label}</span>
      </span>
    </button>
  );
}

interface SceneExitMarkerProps {
  exit: SceneExitDef;
  remainingClues: number;
  totalClues: number;
  hasPendingContact: boolean;
  isNear: boolean;
  interactGlyph?: string;
  onClick: () => void;
}

export function SceneExitMarker({
  exit,
  remainingClues,
  totalClues,
  hasPendingContact,
  isNear,
  interactGlyph = 'E',
  onClick,
}: SceneExitMarkerProps) {
  const isLeft = exit.side === 'left';
  return (
    <button
      type="button"
      data-stage-ui="true"
      data-interaction-state={isNear ? 'reachable' : 'exit'}
      onClick={onClick}
      className={`group flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[10px] shadow-lg backdrop-blur-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f2cb7e]/90 focus-visible:ring-offset-1 focus-visible:ring-offset-[#05070b] ${
        isNear
          ? 'border-[#eab867] bg-[#161108]/95 text-[#f7dfad]'
          : 'border-[#2c3849] bg-[#080c12]/88 text-[#cbd5e1] hover:border-[#eab867] hover:text-[#f7dfad]'
      }`}
    >
      {isLeft ? (
        <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-[#eab867] transition-transform group-hover:-translate-x-0.5" />
      ) : (
        <DoorOpen className="h-3.5 w-3.5 shrink-0 text-[#70d6d1]" />
      )}
      {isNear && (
        <span className="border border-[#eab867]/80 bg-[#eab867]/20 px-1 text-[9px] font-bold text-[#f7dfad]">
          {interactGlyph}
        </span>
      )}
      <span className="max-w-[118px] truncate sm:max-w-none">{exit.label}</span>
      {remainingClues > 0 ? (
        <span className="text-[9px] text-[#eab867]">
          · {remainingClues} {remainingClues === 1 ? 'clue' : 'clues'}
        </span>
      ) : totalClues > 0 ? (
        <span className="text-[9px] text-[#77c294]" title="All clues inspected">
          · ✓
        </span>
      ) : null}
      {hasPendingContact && (
        <span className="text-[9px] text-[#70d6d1]">· Talk</span>
      )}
      {!isLeft && (
        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#eab867] transition-transform group-hover:translate-x-0.5" />
      )}
    </button>
  );
}
