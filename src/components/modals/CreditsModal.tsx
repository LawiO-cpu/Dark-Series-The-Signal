import React, { useEffect } from 'react';
import { Radio, X } from 'lucide-react';
import { APP_VERSION } from '../../config/appRelease';

export interface CreditsEntry {
  role: string;
  name: string;
  detail: string;
}

/**
 * Actual contributor, technology, and licensing information only.
 * No fabricated studio credits, awards, or placeholder claims.
 */
export const CREDITS_ENTRIES: CreditsEntry[] = [
  {
    role: 'Creator & Direction',
    name: 'Lawi Osino Odera',
    detail: 'Original concept, narrative design, systems architecture & production',
  },
  {
    role: '3D & Visual Pipeline',
    name: 'Three.js · Procedural WebGL',
    detail: 'Low-Poly Temporal Noir geometry, shaders & materials (MIT License)',
  },
  {
    role: 'Audio & Foley',
    name: 'Procedural Web Audio API',
    detail: 'Synthesized carrier tones, rain, tape hiss & arcade cues — zero unlicensed samples',
  },
  {
    role: 'Interface & Application',
    name: 'React · TypeScript · Vite · Tailwind CSS',
    detail: 'Open-source web runtime & styling foundation (MIT Licenses)',
  },
  {
    role: 'Iconography',
    name: 'Lucide Icons',
    detail: 'Crisp vector UI icons (ISC License)',
  },
  {
    role: 'Optional Cloud Sync',
    name: 'Firebase Firestore & Auth',
    detail: 'Owner-isolated cloud save vault & anonymous telemetry (Apache 2.0)',
  },
];

interface CreditsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CreditsModal: React.FC<CreditsModalProps> = ({ isOpen, onClose }) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="modal-safe-pad fixed inset-0 z-[var(--z-modal)] flex items-center justify-center bg-black/82 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Credits and Licensing"
    >
      <div className="flex w-full max-w-xl flex-col overflow-hidden border border-[#d99b43]/40 bg-[#070b12] text-[#e6eaef] shadow-2xl">
        <header className="flex items-center justify-between border-b border-[#1c2633] bg-[#0b111b] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Radio className="h-4 w-4 text-[#d99b43]" />
            <div>
              <p className="font-mono text-[10px] tracking-[0.2em] text-[#70c7c4] uppercase">
                Dark Series · Signal 1986 · v{APP_VERSION}
              </p>
              <h2 className="font-display text-xl font-semibold text-[#f0f4f8]">
                Credits &amp; Licensing
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close credits"
            className="border border-[#263242] p-2 text-[#9fb0c2] hover:border-[#d99b43] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="max-h-[65vh] space-y-4 overflow-y-auto px-5 py-5 cockpit-scroll sm:px-6">
          <p className="text-xs leading-relaxed text-[#a9b4c2]">
            An original independent temporal mystery created with procedural 3D environments,
            synthesized Web Audio, and open-source web technology.
          </p>

          <dl className="divide-y divide-[#18212e] border-y border-[#18212e]">
            {CREDITS_ENTRIES.map((item) => (
              <div
                key={item.role}
                className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
              >
                <dt className="shrink-0 font-mono text-[10px] tracking-[0.16em] text-[#d99b43] uppercase">
                  {item.role}
                </dt>
                <dd className="text-left sm:text-right">
                  <strong className="block text-sm font-medium text-[#f0f4f8]">{item.name}</strong>
                  <span className="block text-[11px] text-[#8ea0b5]">{item.detail}</span>
                </dd>
              </div>
            ))}
          </dl>

          <p className="font-mono text-[10px] leading-relaxed tracking-[0.04em] text-[#7c8a9b]">
            Copyright © 2026 Lawi Osino Odera. All Rights Reserved. This is an independent original
            work and is not affiliated with or endorsed by any third-party entertainment franchise.
          </p>
        </div>

        <footer className="flex justify-end border-t border-[#1c2633] bg-[#0a0f17] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="border border-[#d99b43]/60 bg-[#17120a] px-4 py-1.5 font-mono text-[11px] text-[#f4cf8b] hover:bg-[#d99b43] hover:text-[#07090d]"
          >
            Return
          </button>
        </footer>
      </div>
    </div>
  );
};
