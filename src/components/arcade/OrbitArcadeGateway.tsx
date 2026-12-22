import { useEffect, useRef } from 'react';
import { ArrowRight, Radio } from 'lucide-react';
import orbitArcadeLobby from '../../assets/images/orbit_arcade_lobby.webp';
import { soundEngine } from '../../audio/soundEngine';

export interface OrbitArcadeGatewayProps {
  isOpen: boolean;
  reducedMotion?: boolean;
  flashSensitivity?: boolean;
  audioEnabled?: boolean;
  onComplete: () => void;
  onSkip: () => void;
}

const GATEWAY_DURATION_MS = 920;

/**
 * Short, skippable physical doorway transition into Orbit Arcade (Blackwood, 1986).
 * - Frames the glowing retro doorway opening onto the real low-poly arcade interior hall
 * - Respects `reducedMotion` (instant skip with zero blocking delay)
 * - Click anywhere, press Escape/Enter/Space, or tap "Enter Now" to skip immediately
 */
export function OrbitArcadeGateway({
  isOpen,
  reducedMotion = false,
  flashSensitivity = false,
  audioEnabled = true,
  onComplete,
  onSkip,
}: OrbitArcadeGatewayProps) {
  const firedRef = useRef(false);

  useEffect(() => {
    if (!isOpen) {
      firedRef.current = false;
      return;
    }

    if (reducedMotion) {
      if (!firedRef.current) {
        firedRef.current = true;
        onComplete();
      }
      return;
    }

    if (audioEnabled && soundEngine.isEnabled()) {
      soundEngine.playArcadeCoin();
    }

    const timer = window.setTimeout(() => {
      if (!firedRef.current) {
        firedRef.current = true;
        onComplete();
      }
    }, GATEWAY_DURATION_MS);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!firedRef.current) {
          firedRef.current = true;
          onSkip();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, reducedMotion, audioEnabled, onComplete, onSkip]);

  if (!isOpen || reducedMotion) return null;

  const handleSkipNow = () => {
    if (!firedRef.current) {
      firedRef.current = true;
      onSkip();
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Entering Orbit Arcade"
      aria-modal="true"
      onClick={handleSkipNow}
      className="fixed inset-0 z-[90] flex flex-col items-center justify-center overflow-hidden bg-[#040911] cursor-pointer select-none"
    >
      {/* Low-poly Orbit Arcade interior rushing forward through the rain-lit doorway */}
      <img
        src={orbitArcadeLobby}
        alt=""
        className="orbit-gateway-zoom absolute inset-0 h-full w-full object-cover object-center"
      />

      {/* Warm amber & cyan storefront doorway frame */}
      <div
        aria-hidden="true"
        className="orbit-gateway-doors pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <div className="h-[78%] w-[86%] max-w-[920px] border border-[#f2cb7e]/45 shadow-[inset_0_0_90px_rgba(0,0,0,0.65),0_0_65px_rgba(217,155,67,0.22)]" />
      </div>

      {/* Measured contrast veil */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#040810]/85 via-[#050c16]/25 to-[#040810]/78"
      />

      {/* Restrained CRT horizontal phosphor activation sweep (skipped under flash sensitivity) */}
      {!flashSensitivity && (
        <div
          aria-hidden="true"
          className="cin-crt-beam pointer-events-none absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-gradient-to-r from-transparent via-[#7ae6db] to-transparent opacity-80"
        />
      )}

      {/* Illuminated 1986 Neon Marquee Sign */}
      <div className="orbit-gateway-marquee relative z-10 flex flex-col items-center gap-2 px-6 text-center">
        <div className="inline-flex items-center gap-2 border border-[#f2cb7e]/75 bg-[#0a121c]/90 px-4 py-1.5 shadow-[0_0_32px_rgba(242,203,126,0.28)]">
          <Radio className="h-3.5 w-3.5 text-[#70c7c4]" />
          <span className="font-mono text-[10px] tracking-[0.26em] text-[#7ae6db] uppercase">
            Blackwood · River Road · 1986
          </span>
        </div>
        <h2 className="font-display text-[clamp(2.1rem,6vw,3.6rem)] font-bold tracking-[0.14em] text-[#fff2d4] drop-shadow-[0_4px_26px_rgba(234,184,103,0.45)]">
          ORBIT ARCADE
        </h2>
        <p className="font-mono text-[11px] tracking-[0.2em] text-[#b9d7e8] uppercase">
          9 Cabinets · Free Play · 86.6 FM
        </p>
      </div>

      {/* Instant skip affordance */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleSkipNow();
        }}
        className="absolute right-5 bottom-6 z-20 inline-flex min-h-[40px] items-center gap-1.5 border border-white/25 bg-[#060d17]/90 px-4 font-mono text-[10px] tracking-[0.14em] text-[#dce8f5] uppercase transition-colors hover:border-[#f2cb7e] hover:text-[#fff2d4]"
      >
        <span>Enter Now</span>
        <ArrowRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
