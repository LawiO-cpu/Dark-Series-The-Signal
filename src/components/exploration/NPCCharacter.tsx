import { MessageSquare, Puzzle } from 'lucide-react';
import { CharacterPortrait } from '../visuals/CharacterPortraits';
import type { YearKey } from '../../types/game';
import type { NpcEmoteState } from '../../types/exploration';

interface NPCCharacterProps {
  speakerId: string | null;
  speakerName: string;
  year: YearKey;
  facingLeft: boolean;
  isEcho: boolean;
  finished: boolean;
  isNear: boolean;
  emote?: NpcEmoteState;
  speechSnippet: string | null;
  speechHeader: string;
  showTalkHint: boolean;
  reducedMotion: boolean;
  hideSprite?: boolean;
  largeText?: boolean;
  onClick: () => void;
}

export function NPCCharacter({
  speakerId,
  speakerName,
  year,
  facingLeft,
  isEcho,
  finished,
  isNear,
  emote = 'idle',
  speechSnippet,
  speechHeader,
  showTalkHint,
  reducedMotion,
  hideSprite = false,
  largeText = false,
  onClick,
}: NPCCharacterProps) {
  const strokeColor = isEcho ? '#70d6d1' : finished ? '#5ba4a4' : '#eab867';
  const fillBody = isEcho ? 'rgba(13, 28, 34, 0.72)' : '#131b25';
  const fillHead = isEcho ? 'rgba(18, 38, 46, 0.78)' : '#192330';
  const showBubble = Boolean(speechSnippet);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Speak with ${speakerName}`}
      className="group relative -translate-x-1/2 -translate-y-full pb-1 focus-visible:outline-none"
    >
      {showBubble && (
        <div
          className={`pointer-events-none mx-auto mb-2 w-max max-w-[210px] sm:max-w-[250px] border px-3 py-2 text-left shadow-[0_12px_28px_rgba(0,0,0,0.92)] transition-all ${
            isEcho
              ? 'border-[#70d6d1]/80 bg-[#07161b]/96 text-[#dffaf6]'
              : 'border-[#eab867]/85 bg-[#0d1016]/96 text-[#f7f2e7]'
          }`}
        >
          <div className="mb-0.5 flex items-center justify-between gap-2 font-mono text-[9px] tracking-wider uppercase">
            <span className={`truncate ${isEcho ? 'text-[#70d6d1]' : 'text-[#eab867]'}`}>
              {speechHeader}
            </span>
            {showTalkHint && (
              <span className="shrink-0 border border-[#eab867]/60 bg-[#eab867]/15 px-1 text-[8px] font-bold text-[#f7dfad]">
                E · TALK
              </span>
            )}
          </div>
          <p className={`line-clamp-3 leading-snug italic text-[#e2e8f0] ${largeText ? 'text-[13px]' : 'text-[11px]'}`}>
            “{speechSnippet}”
          </p>
          <svg width="14" height="7" viewBox="0 0 14 7" className="mx-auto -mb-[15px] mt-1 block" aria-hidden="true">
            <path
              d="M1 0 L7 6 L13 0 Z"
              fill={isEcho ? '#07161b' : '#0d1016'}
              stroke={isEcho ? '#70d6d1' : '#eab867'}
              strokeWidth="1"
            />
          </svg>
        </div>
      )}

      {/* Subtle nameplate (revealed when near, hovered, or awaiting conversation) */}
      <div
        className={`mb-2 inline-flex items-center gap-2 border px-2.5 py-1 font-mono text-[10px] whitespace-nowrap shadow-[0_8px_20px_rgba(0,0,0,0.85)] transition-all ${
          isNear
            ? 'border-[#eab867] bg-[#161108]/96 text-[#f7dfad] scale-105 opacity-100'
            : finished
            ? 'border-[#2c3849]/75 bg-[#080c12]/88 text-[#cbd5e1] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
            : 'border-[#2c3849]/90 bg-[#080c12]/94 text-[#d8e1ec] opacity-85 group-hover:border-[#eab867] group-hover:opacity-100'
        }`}
      >
        {speakerId && (
          <span className="h-5 w-5 shrink-0 overflow-hidden rounded-full border border-[#eab867]/50 bg-[#0a0f17]">
            <CharacterPortrait personId={speakerId} size="sm" year={year} className="!h-5 !w-5" />
          </span>
        )}
        {isNear && !showBubble && (
          <span className="border border-[#eab867]/70 bg-[#eab867]/20 px-1 text-[9px] font-bold text-[#f7dfad]">
            E
          </span>
        )}
        <MessageSquare className={`h-3 w-3 shrink-0 ${isEcho ? 'text-[#70d6d1]' : 'text-[#eab867]'}`} />
        <span className="max-w-[155px] truncate">
          {isEcho ? `${speakerName} · Signal` : finished ? speakerName : `Talk · ${speakerName}`}
        </span>
      </div>

      {hideSprite ? (
        <span className="mx-auto block h-20 w-12" aria-hidden="true" />
      ) : (
      <svg
        width="58"
        height="102"
        viewBox="0 0 58 102"
        style={{ transform: facingLeft ? 'scaleX(-1)' : undefined }}
        className={`mx-auto drop-shadow-[0_10px_16px_rgba(0,0,0,0.88)] transition-transform group-hover:scale-105 ${
          reducedMotion ? '' : 'stage-breath'
        } ${isEcho ? 'opacity-85' : ''}`}
        aria-hidden="true"
      >
        <ellipse cx="29" cy="98" rx="18" ry="4" fill="rgba(0,0,0,0.68)" />
        <ellipse
          cx="29"
          cy="98"
          rx="13"
          ry="2.5"
          fill={isEcho ? 'rgba(112,214,209,0.26)' : finished ? 'rgba(91,164,164,0.18)' : 'rgba(234,184,103,0.2)'}
        />

        {isEcho && (
          <g opacity="0.65">
            <path d="M12 24 A17 17 0 0 1 18 10" fill="none" stroke="#70d6d1" strokeWidth="1.1" strokeDasharray="2 2" />
            <path d="M46 24 A17 17 0 0 0 40 10" fill="none" stroke="#70d6d1" strokeWidth="1.1" strokeDasharray="2 2" />
          </g>
        )}

        <path
          d={
            speakerId === 'emil'
              ? 'M18 44 C18 32, 40 32, 40 44 L41 74 L35 74 L34 95 L30 95 L29 76 L25 95 L21 95 L21 74 L16 74 Z'
              : speakerId === 'hannah'
              ? 'M18 45 C18 34, 40 34, 40 45 L42 68 L35 68 L34 95 L30 95 L29 73 L25 95 L21 95 L21 68 L16 68 Z'
              : 'M17 44 C17 31, 41 31, 41 44 L44 77 L35 77 L34 95 L30 95 L29 77 L25 95 L21 95 L21 77 L14 77 Z'
          }
          fill={fillBody}
          stroke={strokeColor}
          strokeWidth="1.25"
          strokeDasharray={isEcho ? '3 2' : undefined}
        />

        {speakerId === 'voss' && (
          <>
            <path d="M24 37 L29 48 L34 37" fill="none" stroke="#36485e" strokeWidth="1.2" />
            <circle cx="34" cy="45" r="1.6" fill="#eab867" />
            {/* Wristwatch-checking & emotional reaction gestures */}
            {emote === 'watch_check' ? (
              <g>
                <path d="M20 45 L31 53 L35 48" fill="none" stroke="#1e2b3a" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="35.5" cy="47.5" r="2.2" fill="#0d151e" stroke="#eab867" strokeWidth="0.9" />
              </g>
            ) : emote === 'tense' ? (
              <path d="M39 44 L45 55 L39 62" fill="none" stroke="#1e2b3a" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
            ) : emote === 'shaken' ? (
              <g opacity="0.92">
                <path d="M19 46 L25 57" fill="none" stroke="#1e2b3a" strokeWidth="4" strokeLinecap="round" />
                <path d="M39 46 L35 55" fill="none" stroke="#1e2b3a" strokeWidth="4" strokeLinecap="round" />
              </g>
            ) : null}
          </>
        )}
        {speakerId === 'maren' && (
          <>
            <rect x="35" y="47" width="4" height="16" rx="1.5" fill="#2c3e4c" stroke="#9ee0d8" strokeWidth="0.8" />
            <circle cx="31" cy="39" r="1.4" fill="#d99b43" />
          </>
        )}
        {speakerId === 'hannah' && (
          <path d="M23 36 L29 45 L35 36" fill="none" stroke="#eab867" strokeWidth="1.2" />
        )}
        {speakerId === 'emil' && (
          <path d="M24 48 Q29 52 34 48" fill="none" stroke="#d99b43" strokeWidth="1.1" />
        )}
        {(speakerId === 'daniel' || speakerId === 'operator') && (
          <rect x="19" y="54" width="6" height="9" rx="1" fill="#0d151c" stroke="#5ba4a4" strokeWidth="0.9" />
        )}
        {speakerId === 'lukas' && (
          <>
            <path d="M23 36 L29 46 L35 36" fill="none" stroke="#70c7c4" strokeWidth="1.2" />
            <rect x="18" y="48" width="7" height="10" rx="1" fill="#1d2938" stroke="#eab867" strokeWidth="0.8" />
            {/* Slung surveyor blueprint roll & plumb bob */}
            <line x1="16" y1="38" x2="38" y2="62" stroke="#cbd5e1" strokeWidth="3.2" strokeLinecap="round" opacity="0.85" />
            <circle cx="38" cy="65" r="1.6" fill="#eab867" />
          </>
        )}
        {speakerId === 'jonas' && (
          <>
            {/* Storm parka collar & waist lantern */}
            <path d="M20 35 Q29 41 38 35 L36 65 L22 65 Z" fill="none" stroke="#647486" strokeWidth="1.35" />
            <rect x="35" y="53" width="5" height="8" rx="1" fill="#1f2937" stroke="#94a3b8" strokeWidth="0.9" />
          </>
        )}

        <circle
          cx="29"
          cy={speakerId === 'voss' && emote === 'watch_check' ? 24.5 : 23}
          r="8.5"
          fill={fillHead}
          stroke={strokeColor}
          strokeWidth="1.25"
          strokeDasharray={isEcho ? '3 2' : undefined}
        />
        {speakerId === 'voss' && (
          <path
            d={emote === 'watch_check' ? 'M20 19.5 L39 20.5 L36 14.5 L22 14.5 Z' : 'M20 18 L39 18 L36 13 L22 13 Z'}
            fill="#18222e"
            stroke="#eab867"
            strokeWidth="1"
          />
        )}
        {speakerId === 'lukas' && (
          <path d="M20 19 L40 20 L35 14 L22 14.5 Z" fill="#1b2733" stroke="#70c7c4" strokeWidth="0.9" />
        )}
        {speakerId === 'jonas' && (
          <path d="M18 28 Q19 11 29 11 Q39 11 40 28" fill="none" stroke="#647486" strokeWidth="2.4" />
        )}
        {speakerId === 'emil' && (
          <circle cx="32" cy="23" r="2.3" fill="none" stroke="#d99b43" strokeWidth="0.9" />
        )}
        {(speakerId === 'operator' || speakerId === 'daniel') && (
          <path d="M21 21 A8.5 8.5 0 0 1 37 21" fill="none" stroke={strokeColor} strokeWidth="1.8" />
        )}
        {!finished && <circle cx="29" cy="7" r="2.4" fill={strokeColor} opacity="0.92" />}
      </svg>
      )}
    </button>
  );
}

interface PuzzleDeviceProps {
  year: YearKey;
  title: string;
  solved: boolean;
  decisionReady: boolean;
  chosen: boolean;
  isNear: boolean;
  alignRight?: boolean;
  hideSprite?: boolean;
  onClick: () => void;
}

export function PuzzleDeviceNode({
  year,
  title,
  solved,
  decisionReady,
  chosen,
  isNear,
  alignRight = false,
  hideSprite = false,
  onClick,
}: PuzzleDeviceProps) {
  const accent = decisionReady ? '#eab867' : year === 1920 ? '#d99b43' : year === 1953 ? '#eab867' : '#70d6d1';
  const led = solved ? '#77c294' : '#eab867';

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={decisionReady ? 'Broadcast episode decision' : `Open puzzle: ${title}`}
      className="group relative -translate-x-1/2 -translate-y-full pb-1 focus-visible:outline-none"
    >
      <div
        className={`mb-2 flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] whitespace-nowrap shadow-[0_8px_20px_rgba(0,0,0,0.85)] transition-all ${
          alignRight ? '-translate-x-8 sm:-translate-x-12' : ''
        } ${
          isNear
            ? 'border-[#70d6d1] bg-[#091c20]/96 text-[#d2faf5] scale-105 opacity-100'
            : decisionReady
            ? 'border-[#d99b43] bg-[#171108]/95 text-[#f7dfad] opacity-95'
            : 'border-[#2f4b52] bg-[#081216]/94 text-[#9ee0d8] opacity-70 group-hover:border-[#70d6d1] group-hover:opacity-100'
        }`}
      >
        {isNear && (
          <span className="border border-[#70d6d1]/70 bg-[#70d6d1]/20 px-1 text-[9px] font-bold">E</span>
        )}
        <Puzzle className="h-3 w-3 shrink-0" />
        <span className="max-w-[150px] truncate">
          {chosen ? 'Decision Logged' : decisionReady ? 'Signal Ready · Decide' : solved ? 'Puzzle Solved' : title}
        </span>
      </div>

      {hideSprite ? (
        <span className="mx-auto block h-12 w-12" aria-hidden="true" />
      ) : year === 1920 ? (
        <svg width="62" height="74" viewBox="0 0 60 72" className="mx-auto drop-shadow-[0_8px_14px_rgba(0,0,0,0.9)] transition-transform group-hover:scale-105" aria-hidden="true">
          <ellipse cx="30" cy="69" rx="19" ry="3.5" fill="rgba(0,0,0,0.72)" />
          <rect x="27" y="42" width="6" height="26" fill="#231b12" stroke="#5b452a" strokeWidth="1" />
          <rect x="18" y="64" width="24" height="4.5" rx="1" fill="#2b2116" />
          <rect x="11" y="20" width="38" height="24" rx="2" fill="#17120c" stroke={accent} strokeWidth="1.3" />
          <rect x="17" y="10" width="16" height="16" rx="2" fill="#6b3e1d" stroke="#eab867" strokeWidth="1.1" />
          <line x1="18" y1="14" x2="32" y2="14" stroke="#f7dfad" strokeWidth="0.9" opacity="0.6" />
          <line x1="18" y1="18" x2="32" y2="18" stroke="#f7dfad" strokeWidth="0.9" opacity="0.6" />
          <circle cx="41" cy="31" r="5" fill="#090806" stroke="#d99b43" strokeWidth="1" />
          <line x1="41" y1="31" x2="44" y2="28" stroke="#f7dfad" strokeWidth="1.1" />
          <circle cx="25" cy="7" r="2.8" fill={led} opacity="0.9" />
        </svg>
      ) : year === 1953 ? (
        <svg width="62" height="74" viewBox="0 0 60 72" className="mx-auto drop-shadow-[0_8px_14px_rgba(0,0,0,0.9)] transition-transform group-hover:scale-105" aria-hidden="true">
          <ellipse cx="30" cy="69" rx="19" ry="3.5" fill="rgba(0,0,0,0.72)" />
          <rect x="26" y="42" width="8" height="26" fill="#181c22" stroke="#363e49" strokeWidth="1" />
          <rect x="20" y="65" width="20" height="4" rx="1" fill="#21262e" />
          <rect x="10" y="16" width="40" height="28" rx="3" fill="#151412" stroke={accent} strokeWidth="1.35" />
          <rect x="17" y="8" width="5" height="9" rx="2.5" fill="rgba(234,184,103,0.45)" stroke="#eab867" strokeWidth="1" />
          <rect x="26" y="8" width="5" height="9" rx="2.5" fill="rgba(234,184,103,0.45)" stroke="#eab867" strokeWidth="1" />
          <circle cx="24" cy="30" r="6" fill="#090b0e" stroke="#94a3b8" strokeWidth="1" />
          <line x1="24" y1="30" x2="27.5" y2="26.5" stroke="#eab867" strokeWidth="1.3" />
          <circle cx="40" cy="38" r="2.2" fill={led} />
        </svg>
      ) : (
        <svg width="62" height="74" viewBox="0 0 60 72" className="mx-auto drop-shadow-[0_8px_14px_rgba(0,0,0,0.9)] transition-transform group-hover:scale-105" aria-hidden="true">
          <ellipse cx="30" cy="69" rx="19" ry="3.5" fill="rgba(0,0,0,0.72)" />
          <path d="M16 42 Q6 56 12 68" fill="none" stroke="#263442" strokeWidth="2" strokeLinecap="round" />
          <rect x="26" y="42" width="8" height="26" fill="#141d28" stroke="#2b3a4b" strokeWidth="1" />
          <rect x="21" y="65" width="18" height="4" rx="1" fill="#1c2735" />
          <rect x="10" y="14" width="40" height="30" rx="2.5" fill="#0c151e" stroke={accent} strokeWidth="1.4" />
          <rect x="15" y="18" width="22" height="14" rx="1" fill="#050b10" stroke="#29404b" strokeWidth="1" />
          <line x1="16" y1="20" x2="23" y2="20" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="1" />
          <path
            d={year === 2019 ? 'M17 28 L20 22 L23 26 L26 19 L29 27 L32 21 L35 26' : 'M17 25 L21 25 L23 20 L26 29 L29 22 L31 25 L35 25'}
            fill="none"
            stroke={accent}
            strokeWidth="1.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="17" cy="38" r="2" fill={led} />
          <circle cx="24" cy="38" r="2" fill="#5ba4a4" />
          <line x1="42" y1="3" x2="42" y2="14" stroke="#70c7c4" strokeWidth="1.5" />
          <circle cx="42" cy="3" r="2.5" fill={accent} />
        </svg>
      )}
    </button>
  );
}
