import type { CharacterPose } from '../../types/exploration';
import type { YearKey } from '../../types/game';

interface PlayerCharacterProps {
  year: YearKey;
  pose: CharacterPose;
  facing: 'left' | 'right';
  stridePhase: number;
  breathPhase: number;
  screenScale: number;
  flashlightOn: boolean;
  flashlightDeg: number;
  speechBubble: string | null;
  ambientRimHex?: string;
  reducedMotion: boolean;
  hideSprite?: boolean;
  largeText?: boolean;
}

export function PlayerCharacter({
  year,
  pose,
  facing,
  stridePhase,
  breathPhase,
  screenScale,
  flashlightOn,
  flashlightDeg,
  speechBubble,
  ambientRimHex = '#eab867',
  reducedMotion,
  hideSprite = false,
  largeText = false,
}: PlayerCharacterProps) {
  const isMoving = pose === 'walk' || pose === 'brisk';
  const isCrouch = pose === 'crouch';
  const isPickup = pose === 'pickup';
  const isInspect = pose === 'inspect' || isCrouch || isPickup;
  const isRadio = pose === 'radio';
  const isPresent = pose === 'present_evidence';
  const isReflective = pose === 'reflective_pause';
  const isTurn = pose === 'turn';

  const legSwing = isMoving ? Math.sin(stridePhase) * (pose === 'brisk' ? 22 : 16) : 0;
  const bodyBob = isMoving
    ? Math.abs(Math.sin(stridePhase)) * (pose === 'brisk' ? -3 : -2)
    : isCrouch
    ? 17
    : isPickup
    ? 11
    : isInspect
    ? 5.5
    : reducedMotion
    ? 0
    : Math.sin(breathPhase) * -1.1;

  const armAngle =
    facing === 'right'
      ? Math.max(-48, Math.min(48, flashlightDeg - 90))
      : Math.max(-48, Math.min(48, -flashlightDeg - 90));

  const torsoLean = pose === 'brisk' ? 4.5 : isCrouch ? 24 : isPickup ? 18 : isInspect ? 11 : 0;

  return (
    <div
      style={{
        transform: `translate(-50%, -100%) scale(${screenScale.toFixed(3)})`,
        transformOrigin: '50% 100%',
      }}
      className="pointer-events-none select-none will-change-transform"
    >
      {/* Two-Way Investigator Reply Bubble */}
      {speechBubble && (
        <div className="mx-auto mb-2 w-max max-w-[205px] sm:max-w-[245px] border border-[#70d6d1]/85 bg-[#071419]/96 px-3 py-1.5 text-left shadow-[0_12px_26px_rgba(0,0,0,0.92)]">
          <span className="mb-0.5 block font-mono text-[9px] tracking-[0.16em] text-[#70d6d1]">
            YOU · {year}
          </span>
          <p className={`line-clamp-3 leading-snug text-[#e2f7f5] ${largeText ? 'text-[13px]' : 'text-[11px]'}`}>
            “{speechBubble}”
          </p>
          <svg width="12" height="6" viewBox="0 0 12 6" className="mx-auto -mb-[12px] mt-1 block" aria-hidden="true">
            <path d="M1 0 L6 5 L11 0 Z" fill="#071419" stroke="#70d6d1" strokeWidth="1" />
          </svg>
        </div>
      )}

      {!hideSprite && (
      <svg
        width="68"
        height="112"
        viewBox="0 0 68 112"
        className="overflow-visible drop-shadow-[0_12px_20px_rgba(0,0,0,0.94)]"
        style={{
          transform: `translateY(${bodyBob.toFixed(1)}px) scaleX(${
            facing === 'left' ? (isTurn ? -0.84 : -1) : isTurn ? 0.84 : 1
          })`,
          transition: reducedMotion ? 'none' : 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="invCoatShade" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#223042" />
            <stop offset="55%" stopColor="#16202d" />
            <stop offset="100%" stopColor="#0d141d" />
          </linearGradient>
        </defs>

        {/* Dynamic contact shadow + environmental wet asphalt reflection */}
        <ellipse
          cx="34"
          cy={isCrouch ? 90 : isPickup ? 96 : 107}
          rx={isCrouch ? 23 : 19}
          ry={isCrouch ? 5 : 4}
          fill="rgba(0,0,0,0.82)"
        />
        <ellipse
          cx="34"
          cy={isCrouch ? 91.5 : isPickup ? 97.5 : 108.5}
          rx="14"
          ry="2.4"
          fill={flashlightOn ? 'rgba(247,223,173,0.24)' : `${ambientRimHex}30`}
        />

        {isMoving && (
          <g opacity="0.38">
            <circle cx="16" cy="105" r="2.6" fill="#94a3b8" />
            <circle cx="9" cy="103" r="1.8" fill="#94a3b8" />
          </g>
        )}

        {/* Legs (bent knee kinematics during crouch/pickup) */}
        {isCrouch ? (
          <>
            <path d="M26 70 L20 84 L29 89" fill="none" stroke="#101822" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M35 70 L45 81 L42 90" fill="none" stroke="#182433" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          </>
        ) : (
          <>
            <g transform={`rotate(${isInspect ? -14 : (-legSwing).toFixed(1)} 34 69)`}>
              <rect x="28" y="69" width="5.5" height="33" rx="2.5" fill="#0f1720" stroke="#2c3a4b" strokeWidth="1" />
              <path d="M27 100 L37 100 L38 104 L27 104 Z" fill="#18202b" />
            </g>
            <g transform={`rotate(${isInspect ? 18 : legSwing.toFixed(1)} 34 69)`}>
              <rect x="35" y="69" width="5.5" height="33" rx="2.5" fill="#16212e" stroke="#3e4f63" strokeWidth="1" />
              <path d="M34 100 L44 100 L45 104 L34 104 Z" fill="#222d3c" />
            </g>
          </>
        )}

        {/* Upper body & weathered 1986 field coat with dynamic environmental rim light */}
        <g transform={`rotate(${torsoLean} 34 68)`}>
          {/* Scarf tail */}
          <path
            d={
              pose === 'brisk'
                ? 'M24 35 Q10 38 4 33 Q12 43 26 40 Z'
                : isMoving
                ? 'M25 35 Q14 40 9 37 Q15 45 26 41 Z'
                : 'M25 35 Q19 43 18 49 Q23 47 26 41 Z'
            }
            fill="#8b3430"
            opacity="0.94"
          />

          {/* Blackwood trench coat */}
          <path
            d="M23 36 C23 29, 45 29, 45 36 L49 75 L37 76 L31 76 L19 75 Z"
            fill="url(#invCoatShade)"
            stroke={ambientRimHex}
            strokeOpacity="0.72"
            strokeWidth="1.25"
          />
          <path d="M28 33 L34 42 L40 33" fill="none" stroke={ambientRimHex} strokeOpacity="0.54" strokeWidth="1.2" />
          <line x1="34" y1="42" x2="34" y2="75" stroke="#2c3c4f" strokeWidth="0.9" />
          <circle cx="36.5" cy="50" r="0.9" fill="#9fb0c2" />
          <circle cx="36.5" cy="58" r="0.9" fill="#9fb0c2" />

          {/* Belt & analog cassette field pack */}
          <rect x="20.5" y="53.5" width="10" height="13" rx="1.5" fill="#10171f" stroke="#5ba4a4" strokeWidth="1" />
          <rect x="22.5" y="55.5" width="6" height="4" rx="0.6" fill="#071216" />
          <circle cx="24" cy="57.5" r="0.9" fill="#70d6d1" />
          <circle cx="27" cy="57.5" r="0.9" fill="#eab867" />
          <line x1="23" y1="36" x2="24" y2="54" stroke="#5ba4a4" strokeWidth="1.1" />

          {/* Head & 1986 headphones */}
          <circle cx="34" cy="20" r="8.5" fill="#1d2938" stroke={ambientRimHex} strokeOpacity="0.82" strokeWidth="1.25" />
          <path d="M26 19 A8.5 8.5 0 0 1 42 19" fill="none" stroke="#d99b43" strokeWidth="2.1" />
          <rect x="30.5" y="17" width="3.5" height="6" rx="1.5" fill="#d99b43" />

          {/* Action arm: evidence folio vs reflective pause vs radio tuning vs crouch/pickup reach vs brass flashlight */}
          {isPresent ? (
            <g>
              <path d="M36 41 L51 39" fill="none" stroke="#243140" strokeWidth="4.8" strokeLinecap="round" />
              <rect x="49" y="32" width="7" height="10" rx="0.8" fill="#e6dcc8" stroke="#d99b43" strokeWidth="1" />
            </g>
          ) : isReflective ? (
            <g>
              <path d="M27 42 L34 37 L38 43" fill="none" stroke="#243140" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          ) : isRadio ? (
            <g>
              <path d="M36 41 L46 34 L45 25" fill="none" stroke="#243140" strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round" />
              <rect x="42" y="19" width="7" height="10" rx="1" fill="#111820" stroke="#70d6d1" strokeWidth="1" />
              <line x1="47.5" y1="12" x2="47.5" y2="19" stroke="#70d6d1" strokeWidth="1.1" />
              <circle cx="45.5" cy="22" r="1.2" fill="#eab867" />
            </g>
          ) : isPickup ? (
            <g>
              <path d="M36 41 L48 53 L53 60" fill="none" stroke="#243140" strokeWidth="4.8" strokeLinecap="round" strokeLinejoin="round" />
              <rect x="50" y="57" width="7" height="8" rx="1" fill="#121c26" stroke="#70d6d1" strokeWidth="1" />
              <line x1="55" y1="49" x2="55" y2="57" stroke="#9ee0d8" strokeWidth="1" />
            </g>
          ) : isCrouch ? (
            <g>
              <path d="M36 41 L47 50 L54 54" fill="none" stroke="#243140" strokeWidth="4.8" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="55" cy="54.5" r="3" fill="#eab867" opacity="0.88" />
            </g>
          ) : isInspect ? (
            <g>
              <line x1="36" y1="41" x2="50" y2="54" stroke="#243140" strokeWidth="4.8" strokeLinecap="round" />
              <circle cx="51" cy="55" r="2.3" fill="#eab867" />
            </g>
          ) : (
            <g transform={`rotate(${armAngle.toFixed(1)} 36 40)`}>
              <line x1="36" y1="40" x2="51" y2="41" stroke="#243140" strokeWidth="5" strokeLinecap="round" />
              <rect x="49" y="38.5" width="8.5" height="4.5" rx="1" fill="#d99b43" />
              {flashlightOn && (
                <>
                  <circle cx="58.5" cy="40.8" r="6" fill="rgba(255,241,199,0.28)" />
                  <circle cx="58" cy="40.8" r="3" fill="#fff1c7" opacity="0.96" />
                </>
              )}
            </g>
          )}
        </g>
      </svg>
      )}
    </div>
  );
}
