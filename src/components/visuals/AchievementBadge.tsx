import { useId } from 'react';
import type { AchievementEmblemKind, AchievementTier } from '../../types/game';
import { ACHIEVEMENT_TIER_META } from '../../data/achievements';

export type BadgeSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE_PX: Record<BadgeSize, number> = {
  xs: 34,
  sm: 44,
  md: 60,
  lg: 78,
  xl: 108,
};

function EmblemGlyph({
  emblem,
  stroke,
  bright,
  muted,
  unlocked,
  secret,
}: {
  emblem: AchievementEmblemKind;
  stroke: string;
  bright: string;
  muted: string;
  unlocked: boolean;
  secret?: boolean;
}) {
  if (!unlocked && secret) {
    return (
      <g stroke={muted} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M50 31 L67 61 L33 61 Z" strokeDasharray="3 3" />
        <circle cx="50" cy="51" r="6" />
        <path d="M50 38 V41 M50 61 V65" />
      </g>
    );
  }

  const line = unlocked ? bright : muted;
  const secondary = unlocked ? stroke : muted;

  switch (emblem) {
    case 'trace':
      // River Road headlight & footprint echo trace
      return (
        <g stroke={line} strokeWidth="2.1" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="50" cy="48" r="14" stroke={secondary} strokeDasharray="3 3" />
          <circle cx="50" cy="48" r="5" fill={unlocked ? line : 'none'} />
          <path d="M50 28 V36 M50 60 V68 M30 48 H38 M62 48 H70" />
        </g>
      );

    case 'carrier866':
      // Carrier sine lock + 86.6 reticle
      return (
        <g stroke={line} strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M27 50 Q33 34 39 50 T51 50 T63 50 T73 50" />
          <line x1="26" y1="62" x2="74" y2="62" stroke={secondary} strokeWidth="1.6" />
          <circle cx="50" cy="36" r="3.5" fill={unlocked ? secondary : 'none'} />
        </g>
      );

    case 'redthread':
      // Two pinned evidence nodes connected by red/amber thread
      return (
        <g stroke={line} strokeWidth="2.1" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <line x1="36" y1="60" x2="64" y2="40" stroke={unlocked ? '#e27463' : secondary} strokeWidth="2.4" />
          <circle cx="36" cy="60" r="6.5" fill={unlocked ? '#161b24' : 'none'} />
          <circle cx="64" cy="40" r="6.5" fill={unlocked ? '#161b24' : 'none'} />
          <circle cx="36" cy="60" r="2.2" fill={line} />
          <circle cx="64" cy="40" r="2.2" fill={line} />
        </g>
      );

    case 'hypothesis':
      // Triangle prism & orbital nexus
      return (
        <g stroke={line} strokeWidth="2.1" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="50,31 68,62 32,62" />
          <circle cx="50" cy="51" r="6" stroke={secondary} />
          <circle cx="50" cy="51" r="2" fill={line} />
        </g>
      );

    case 'cassette':
      // Analog cassette twin spools + tape ribbon
      return (
        <g stroke={line} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <rect x="29" y="36" width="42" height="28" rx="3" />
          <circle cx="41" cy="50" r="5" stroke={secondary} />
          <circle cx="59" cy="50" r="5" stroke={secondary} />
          <line x1="41" y1="55" x2="59" y2="55" strokeWidth="1.6" />
          <path d="M36 64 L40 59 H60 L64 64" strokeWidth="1.5" />
        </g>
      );

    case 'terminal':
      // CRT terminal frame + prompt chevron
      return (
        <g stroke={line} strokeWidth="2.1" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <rect x="30" y="34" width="40" height="32" rx="2.5" />
          <path d="M38 45 L45 50 L38 55" />
          <line x1="49" y1="55" x2="61" y2="55" stroke={secondary} strokeWidth="2.4" />
        </g>
      );

    case 'quarter':
      // 1986 Orbit Arcade brass token
      return (
        <g stroke={line} strokeWidth="2.1" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="50" cy="50" r="16" />
          <circle cx="50" cy="50" r="11" stroke={secondary} strokeDasharray="3 2" />
          <path d="M50 40 V60 M45 45 L50 40 L55 45" />
        </g>
      );

    case 'maze':
      // Pine maze corridors + central exit beacon
      return (
        <g stroke={line} strokeWidth="2.1" fill="none" strokeLinecap="square" strokeLinejoin="miter">
          <path d="M32 34 H68 V66 H32 V42 H58 V58 H40 V48 H50" />
          <circle cx="50" cy="50" r="2.8" fill={unlocked ? secondary : 'none'} stroke="none" />
        </g>
      );

    case 'seam':
      // Folded seam diamond + split line
      return (
        <g stroke={line} strokeWidth="2.1" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="50,29 69,50 50,71 31,50" />
          <line x1="50" y1="29" x2="50" y2="71" stroke={secondary} strokeDasharray="3 2" />
          <circle cx="50" cy="50" r="4.5" fill={unlocked ? line : 'none'} />
        </g>
      );

    case 'cycle':
      // Double concentric loop arrows
      return (
        <g stroke={line} strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M35 45 A16 16 0 0 1 64 42" />
          <polyline points="60,36 65,42 58,44" />
          <path d="M65 55 A16 16 0 0 1 36 58" stroke={secondary} />
          <polyline points="40,64 35,58 42,56" stroke={secondary} />
          <circle cx="50" cy="50" r="3" fill={line} />
        </g>
      );

    case 'dossier':
      // Stamped folder tab & evidence clip
      return (
        <g stroke={line} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M31 37 H45 L49 41 H69 V64 H31 Z" />
          <line x1="38" y1="49" x2="62" y2="49" stroke={secondary} />
          <line x1="38" y1="55" x2="56" y2="55" stroke={secondary} />
        </g>
      );

    case 'clean':
      // Precision calibration crosshair + checkmark needle
      return (
        <g stroke={line} strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="50" cy="50" r="15" stroke={secondary} />
          <path d="M41 51 L47 57 L60 43" />
          <path d="M50 30 V35 M50 65 V70 M30 50 H35 M65 50 H70" strokeWidth="1.6" />
        </g>
      );

    case 'cipher':
      // Concentric rotor cipher dial
      return (
        <g stroke={line} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="50" cy="50" r="16" />
          <circle cx="50" cy="50" r="9.5" stroke={secondary} />
          <path d="M50 34 V40.5 M50 59.5 V66 M34 50 H40.5 M59.5 50 H66" />
          <circle cx="50" cy="50" r="3" fill={unlocked ? line : 'none'} />
        </g>
      );

    case 'witness':
      // Acoustic witness eye / truth waveform
      return (
        <g stroke={line} strokeWidth="2.1" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M28 50 Q50 32 72 50 Q50 68 28 50 Z" />
          <circle cx="50" cy="50" r="6.5" stroke={secondary} />
          <circle cx="50" cy="50" r="2.5" fill={line} />
        </g>
      );

    case 'ghostcab':
      // Arcade cabinet bezel + 86.6 antenna spark
      return (
        <g stroke={line} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M37 33 H63 L66 49 L62 67 H38 L34 49 Z" />
          <rect x="41" y="38" width="18" height="12" stroke={secondary} />
          <path d="M45 57 H55" />
        </g>
      );

    case 'finalwave':
      // Tower beacon radiating across 4 strata bars
      return (
        <g stroke={line} strokeWidth="2.1" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M50 33 L42 66 M50 33 L58 66 M44 55 H56" />
          <path d="M39 38 A13 13 0 0 1 61 38" stroke={secondary} />
          <path d="M34 33 A19 19 0 0 1 66 33" stroke={secondary} />
          <circle cx="50" cy="33" r="2.5" fill={line} />
        </g>
      );

    case 'radioband':
      // Multi-band radio dial & needle
      return (
        <g stroke={line} strokeWidth="2.1" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <rect x="29" y="38" width="42" height="24" rx="2" />
          <path d="M35 52 H65" stroke={secondary} strokeWidth="1.5" />
          <path d="M40 48 V56 M48 48 V56 M56 48 V56 M62 48 V56" strokeWidth="1.5" />
          <line x1="51" y1="42" x2="51" y2="59" stroke={unlocked ? '#e27463' : line} strokeWidth="2.4" />
        </g>
      );

    case 'constellation':
      // Five-node full evidence constellation star
      return (
        <g stroke={line} strokeWidth="1.9" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="50,31 67,43 60,64 40,64 33,43" stroke={secondary} />
          <line x1="50" y1="31" x2="40" y2="64" />
          <line x1="50" y1="31" x2="60" y2="64" />
          <line x1="33" y1="43" x2="67" y2="43" />
          <circle cx="50" cy="31" r="2.5" fill={line} />
          <circle cx="67" cy="43" r="2.2" fill={line} />
          <circle cx="33" cy="43" r="2.2" fill={line} />
          <circle cx="40" cy="64" r="2.2" fill={line} />
          <circle cx="60" cy="64" r="2.2" fill={line} />
        </g>
      );

    case 'allthreads':
      // Woven ribbon seal across 4 parallel bars
      return (
        <g stroke={line} strokeWidth="2.1" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <line x1="32" y1="38" x2="68" y2="38" />
          <line x1="32" y1="46" x2="68" y2="46" stroke={secondary} />
          <line x1="32" y1="54" x2="68" y2="54" />
          <line x1="32" y1="62" x2="68" y2="62" stroke={secondary} />
          <path d="M40 34 L50 66 L60 34" strokeWidth="2.3" />
        </g>
      );

    case 'ironvault':
      // Heavy 1953 iron vault wheel
      return (
        <g stroke={line} strokeWidth="2.1" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <rect x="31" y="32" width="38" height="36" rx="3" />
          <circle cx="50" cy="50" r="10" stroke={secondary} />
          <path d="M50 40 V60 M40 50 H60 M43 43 L57 57 M57 43 L43 57" strokeWidth="1.6" />
        </g>
      );

    case 'cab09':
      // Midnight Drive headlights & highway horizon
      return (
        <g stroke={line} strokeWidth="2.1" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M29 63 L43 39 H57 L71 63" />
          <line x1="50" y1="41" x2="50" y2="63" stroke={secondary} strokeDasharray="3 3" />
          <circle cx="42" cy="53" r="3" fill={unlocked ? line : 'none'} />
          <circle cx="58" cy="53" r="3" fill={unlocked ? line : 'none'} />
        </g>
      );

    case 'sovereign':
      // Tri-mark crown + infinity coil (6-ending master seal)
      return (
        <g stroke={line} strokeWidth="2.1" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="50,27 69,48 50,71 31,48" />
          <polygon points="50,35 61,55 39,55" stroke={secondary} />
          <circle cx="50" cy="49" r="3.5" fill={unlocked ? line : 'none'} />
        </g>
      );
  }
}

export function AchievementBadge({
  emblem,
  tier,
  unlocked,
  size = 'md',
  secret,
  className = '',
}: {
  emblem: AchievementEmblemKind;
  tier: AchievementTier;
  unlocked: boolean;
  size?: BadgeSize;
  secret?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const px = SIZE_PX[size];
  const meta = ACHIEVEMENT_TIER_META[tier];
  const frameStroke = unlocked ? meta.accent : '#2a3545';
  const bright = unlocked ? meta.bright : '#526074';
  const muted = unlocked ? meta.muted : '#414f61';

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center select-none ${className}`}
      style={{
        width: px,
        height: px,
        filter: unlocked ? `drop-shadow(0 0 10px ${meta.glowRgba})` : undefined,
      }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 100 100" className="h-full w-full overflow-visible">
        <defs>
          <radialGradient id={`bg_${uid}`} cx="50%" cy="32%" r="68%">
            <stop offset="0%" stopColor={unlocked ? meta.frameBg : '#10151d'} stopOpacity="1" />
            <stop offset="100%" stopColor={unlocked ? '#070a0f' : '#080b10'} stopOpacity="1" />
          </radialGradient>
          <linearGradient id={`rim_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={unlocked ? meta.bright : '#344256'} />
            <stop offset="52%" stopColor={unlocked ? meta.accent : '#222d3c'} />
            <stop offset="100%" stopColor={unlocked ? meta.muted : '#171f2b'} />
          </linearGradient>
        </defs>

        {/* Tier-specific structural chassis */}
        {tier === 'field' && (
          <>
            <circle cx="50" cy="50" r="46" fill={`url(#bg_${uid})`} stroke={`url(#rim_${uid})`} strokeWidth="2.8" />
            <circle
              cx="50"
              cy="50"
              r="39"
              fill="none"
              stroke={frameStroke}
              strokeOpacity={unlocked ? 0.5 : 0.32}
              strokeWidth="1"
              strokeDasharray={unlocked ? undefined : '3 3'}
            />
            {[0, 90, 180, 270].map((deg) => (
              <line
                key={deg}
                x1="50"
                y1="6"
                x2="50"
                y2="12"
                stroke={frameStroke}
                strokeWidth="1.8"
                transform={`rotate(${deg} 50 50)`}
              />
            ))}
          </>
        )}

        {tier === 'classified' && (
          <>
            <polygon
              points="50,4 82,18 96,50 82,82 50,96 18,82 4,50 18,18"
              fill={`url(#bg_${uid})`}
              stroke={`url(#rim_${uid})`}
              strokeWidth="2.8"
            />
            <polygon
              points="50,12 76,24 88,50 76,76 50,88 24,76 12,50 24,24"
              fill="none"
              stroke={frameStroke}
              strokeOpacity={unlocked ? 0.45 : 0.28}
              strokeWidth="1"
              strokeDasharray={unlocked ? undefined : '4 3'}
            />
          </>
        )}

        {tier === 'archivist' && (
          <>
            <polygon
              points="50,3 73,10 90,27 97,50 90,73 73,90 50,97 27,90 10,73 3,50 10,27 27,10"
              fill={`url(#bg_${uid})`}
              stroke={`url(#rim_${uid})`}
              strokeWidth="2.8"
            />
            <circle
              cx="50"
              cy="50"
              r="38"
              fill="none"
              stroke={frameStroke}
              strokeOpacity={unlocked ? 0.6 : 0.28}
              strokeWidth="1.1"
            />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
              <line
                key={deg}
                x1="50"
                y1="9"
                x2="50"
                y2="13.5"
                stroke={unlocked ? meta.bright : '#313e51'}
                strokeWidth="1.6"
                transform={`rotate(${deg} 50 50)`}
              />
            ))}
          </>
        )}

        {tier === 'anomaly' && (
          <>
            <polygon
              points="50,3 88,24 95,50 88,76 50,97 12,76 5,50 12,24"
              fill={`url(#bg_${uid})`}
              stroke={`url(#rim_${uid})`}
              strokeWidth="3"
            />
            <circle
              cx="50"
              cy="50"
              r="37"
              fill="none"
              stroke={unlocked ? '#f7cf80' : '#323f52'}
              strokeOpacity={unlocked ? 0.55 : 0.28}
              strokeWidth="1.2"
              strokeDasharray="6 3"
            />
            <path d="M50 4 L54 12 L46 12 Z" fill={unlocked ? meta.bright : '#344256'} />
            <path d="M50 96 L54 88 L46 88 Z" fill={unlocked ? meta.bright : '#344256'} />
          </>
        )}

        {/* Inner emblem vector illustration */}
        <EmblemGlyph
          emblem={emblem}
          stroke={frameStroke}
          bright={bright}
          muted={muted}
          unlocked={unlocked}
          secret={secret}
        />

        {/* Subtle corner status dot on unlocked */}
        {unlocked && (
          <circle cx="77" cy="23" r="3" fill={meta.bright} stroke="#07090d" strokeWidth="1.4" />
        )}
      </svg>
    </div>
  );
}
