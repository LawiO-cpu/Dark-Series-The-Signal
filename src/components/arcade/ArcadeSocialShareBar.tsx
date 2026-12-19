import React, { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, Image as ImageIcon, Share2 } from 'lucide-react';
import {
  buildSocialShareTargets,
  shareArcadeLinkNative,
  type SocialShareLink,
} from './arcadeSocial';
import { soundEngine } from '../../audio/soundEngine';
import { useLanguage } from '../../i18n/LanguageContext';

interface ArcadeSocialShareBarProps {
  url: string;
  title: string;
  text: string;
  compact?: boolean;
  onExportPng?: () => void;
  exportLabel?: string;
}

const SOCIAL_STYLE: Record<SocialShareLink['id'], string> = {
  x: 'border-[#4a5c73] bg-[#0e151f] text-[#f0f4f8] hover:border-[#f4cf8b]',
  whatsapp: 'border-[#2e6b4f] bg-[#091c14] text-[#8de0b4] hover:border-[#6bc497]',
  telegram: 'border-[#2b5f7a] bg-[#091720] text-[#8fd0f0] hover:border-[#7eb2d4]',
  reddit: 'border-[#7c3e2a] bg-[#1e100b] text-[#ffb89e] hover:border-[#e87966]',
  facebook: 'border-[#334e7c] bg-[#0b1322] text-[#9ec0f5] hover:border-[#7eb2d4]',
  linkedin: 'border-[#2f5878] bg-[#091520] text-[#a3d4f5] hover:border-[#9ee0d8]',
};

export const ArcadeSocialShareBar: React.FC<ArcadeSocialShareBarProps> = ({
  url,
  title,
  text,
  compact = false,
  onExportPng,
  exportLabel,
}) => {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const [nativeMsg, setNativeMsg] = useState<string | null>(null);

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const links = useMemo(
    () => buildSocialShareTargets({ url, title, text }),
    [url, title, text]
  );

  const handleCopy = async () => {
    if (soundEngine.isEnabled()) soundEngine.playArcadeClick();
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const tmp = document.createElement('textarea');
        tmp.value = url;
        tmp.style.position = 'fixed';
        tmp.style.opacity = '0';
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand('copy');
        document.body.removeChild(tmp);
      }
      setCopied(true);
      setNativeMsg(`${t.share.copied}!`);
      window.setTimeout(() => {
        setCopied(false);
        setNativeMsg(null);
      }, 2200);
    } catch {
      setNativeMsg(t.share.copyBlocked);
    }
  };

  const handleNativeShare = async () => {
    if (soundEngine.isEnabled()) soundEngine.playArcadeClick();
    const ok = await shareArcadeLinkNative({ title, text, url });
    if (ok) {
      setNativeMsg(t.share.sharedOk);
      window.setTimeout(() => setNativeMsg(null), 1800);
    }
  };

  return (
    <div
      className={`w-full rounded-[8px] border border-[#26384c] bg-[#060b13]/95 text-left ${
        compact ? 'space-y-1.5 p-2' : 'space-y-2 p-2.5 sm:p-3'
      }`}
    >
      {/* Direct click-to-play link row */}
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          readOnly
          value={url}
          onFocus={(e) => e.currentTarget.select()}
          aria-label={t.share.urlAria}
          className="min-w-0 flex-1 rounded-[5px] border border-[#1f2e40] bg-[#03070d] px-2 py-1.5 font-mono text-[10px] text-[#9ee0d8] outline-none focus:border-[#f4cf8b]"
        />
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-[5px] border border-[#f4cf8b]/60 bg-[#1e1508] px-2.5 font-mono text-[9px] font-bold tracking-[0.1em] text-[#fce3ad] uppercase transition hover:border-[#f4cf8b] hover:bg-[#2c1f0c]"
        >
          {copied ? <Check className="h-3 w-3 text-[#6bc497]" /> : <Copy className="h-3 w-3" />}
          {copied ? t.share.copied : t.share.copyLink}
        </button>
        {canNativeShare && (
          <button
            type="button"
            onClick={handleNativeShare}
            className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-[5px] border border-[#5ba4a4]/65 bg-[#091f22] px-2.5 font-mono text-[9px] font-bold tracking-[0.1em] text-[#9ee0d8] uppercase transition hover:border-[#9ee0d8]"
          >
            <Share2 className="h-3 w-3" />
            {t.share.nativeShare}
          </button>
        )}
      </div>

      {/* Social Media Click-to-Play Anchor Strip (no window.open) */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-mono text-[9px] tracking-[0.1em] text-[#7c8fa3] uppercase">
          {t.share.sharePrefix}
        </span>
        {links.map((item) => (
          <a
            key={item.id}
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              if (soundEngine.isEnabled()) soundEngine.playArcadeClick();
            }}
            className={`inline-flex min-h-[28px] items-center gap-1 rounded-[4px] border px-2 font-mono text-[9px] font-semibold tracking-[0.06em] transition ${SOCIAL_STYLE[item.id]}`}
          >
            {item.label}
            <ExternalLink className="h-2.5 w-2.5 opacity-65" />
          </a>
        ))}
        {onExportPng && (
          <button
            type="button"
            onClick={() => {
              if (soundEngine.isEnabled()) soundEngine.playArcadeClick();
              onExportPng();
            }}
            className="inline-flex min-h-[28px] items-center gap-1 rounded-[4px] border border-[#f4cf8b]/50 bg-[#181207] px-2 font-mono text-[9px] font-semibold tracking-[0.06em] text-[#f4cf8b] transition hover:border-[#f4cf8b]"
          >
            <ImageIcon className="h-2.5 w-2.5" />
            {exportLabel ?? t.share.pngCard}
          </button>
        )}
      </div>

      {nativeMsg && (
        <p className="font-mono text-[9px] text-[#9ee0d8]" role="status">
          {nativeMsg}
        </p>
      )}
    </div>
  );
};
