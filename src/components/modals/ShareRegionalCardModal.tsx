import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Globe2,
  ListOrdered,
  Share2,
  X,
} from 'lucide-react';
import {
  REGIONAL_CARD_FORMATS,
  buildRegionalCardCaption,
  buildRegionalCardFilename,
  buildRegionalCardViewModel,
  downloadRegionalCardPng,
  renderRegionalStatsCard,
  shareRegionalCardPng,
  type RegionalCardFormatId,
  type RegionalCardGroupBy,
  type RegionalCardLayout,
  type RegionalCardSourceData,
  type RegionalCardValueMode,
} from '../../telemetry/regionalStatsCard';

interface ShareRegionalCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  source: RegionalCardSourceData;
  defaultValueMode?: RegionalCardValueMode;
  defaultLayout?: RegionalCardLayout;
  defaultFormat?: RegionalCardFormatId;
  defaultGroupBy?: RegionalCardGroupBy;
}

const GROUP_OPTIONS: ReadonlyArray<{ id: RegionalCardGroupBy; label: string }> = [
  { id: 'countries', label: 'Countries' },
  { id: 'regions', label: 'Regions' },
  { id: 'macroRegions', label: 'Macro-Regions' },
  { id: 'cities', label: 'City Relays' },
];

export function ShareRegionalCardModal({
  isOpen,
  onClose,
  source,
  defaultValueMode = 'percent',
  defaultLayout = 'map_plus_bars',
  defaultFormat = 'landscape_1200x675',
  defaultGroupBy = 'countries',
}: ShareRegionalCardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [formatId, setFormatId] = useState<RegionalCardFormatId>(defaultFormat);
  const [groupBy, setGroupBy] = useState<RegionalCardGroupBy>(defaultGroupBy);
  const [valueMode, setValueMode] = useState<RegionalCardValueMode>(defaultValueMode);
  const [layout, setLayout] = useState<RegionalCardLayout>(defaultLayout);
  const [groupTinyIntoOther, setGroupTinyIntoOther] = useState(false);
  const [customCaption, setCustomCaption] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Stop Escape from bubbling up to parent modals (OwnerTelemetryModal / GlobalRelayMapModal)
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, onClose]);

  const model = useMemo(
    () =>
      buildRegionalCardViewModel(source, {
        groupBy,
        valueMode,
        layout,
        groupTinyIntoOther,
      }),
    [source, groupBy, valueMode, layout, groupTinyIntoOther],
  );

  const generatedCaption = useMemo(() => buildRegionalCardCaption(model), [model]);
  const activeCaption = customCaption ?? generatedCaption;

  // Reset custom caption override whenever key options change
  useEffect(() => {
    setCustomCaption(null);
  }, [groupBy, valueMode, layout, groupTinyIntoOther, source.windowLabel]);

  // Render crisp high-resolution canvas preview
  useEffect(() => {
    if (!isOpen || !canvasRef.current) return;
    renderRegionalStatsCard(canvasRef.current, model, formatId);
  }, [isOpen, model, formatId]);

  if (!isOpen) return null;

  const activeSpec =
    REGIONAL_CARD_FORMATS.find((f) => f.id === formatId) ?? REGIONAL_CARD_FORMATS[0];
  const filename = buildRegionalCardFilename(groupBy, formatId, valueMode);

  const handleDownload = async () => {
    if (!canvasRef.current || exporting) return;
    setExporting(true);
    setStatusMsg(null);
    const ok = await downloadRegionalCardPng(canvasRef.current, filename);
    setStatusMsg(ok ? `Downloaded ${filename}` : 'Could not export PNG.');
    setExporting(false);
  };

  const handleShare = async () => {
    if (!canvasRef.current || exporting) return;
    setExporting(true);
    setStatusMsg(null);
    const res = await shareRegionalCardPng(canvasRef.current, filename, activeCaption);
    setStatusMsg(res.message);
    setExporting(false);
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(activeCaption);
      setCopiedCaption(true);
      window.setTimeout(() => setCopiedCaption(false), 1800);
    } catch {
      setStatusMsg('Could not copy caption automatically.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share Regional Stats Card"
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/82 p-2.5 backdrop-blur-sm sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden border border-[#243244] bg-[#080c12] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#1c2635] bg-[#0b1017] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.16em] text-[#eab867] uppercase">
              <Globe2 className="h-3.5 w-3.5 shrink-0 text-[#5ce1d4]" />
              <span>86.6 FM · Social Dispatch Generator</span>
            </div>
            <h3 className="truncate font-display text-lg font-semibold text-[#f0f4f8] sm:text-xl">
              Share Regional Stats Card
            </h3>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden border border-[#243244] bg-[#070a0f] px-2.5 py-1 font-mono text-[10px] text-[#70c7c4] sm:inline-flex">
              {source.windowLabel}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Share Card modal"
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center border border-[#243244] bg-[#0b1017] text-[#9aa7b8] transition-colors hover:border-[#d99b43] hover:text-[#f0f4f8] sm:min-h-[34px] sm:min-w-[34px]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto cockpit-scroll lg:grid-cols-[minmax(0,1.35fr)_minmax(290px,1fr)]">
          {/* Live Canvas Preview */}
          <div className="flex flex-col items-center justify-center gap-2.5 border-b border-[#1c2635] bg-[#05080d] p-4 sm:p-6 lg:border-b-0 lg:border-r">
            <div className="flex w-full max-w-[680px] items-center justify-center">
              <canvas
                ref={canvasRef}
                aria-label={`${model.title} preview in ${activeSpec.shortLabel}`}
                className="max-h-[54dvh] w-auto max-w-full border border-[#1e2c3e] bg-[#05080d] shadow-[0_18px_50px_rgba(0,0,0,0.65)] lg:max-h-[64dvh]"
              />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-mono text-[10px] text-[#8f9cab]">
              <span>
                {activeSpec.width} × {activeSpec.height} px · {activeSpec.ratioLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeSpec.usageHint}</span>
            </div>
          </div>

          {/* Controls Panel */}
          <div className="flex min-h-0 flex-col justify-between gap-4 p-4 sm:p-5">
            <div className="space-y-4">
              {/* Format Selector (4 social ratios) */}
              <div>
                <span className="block font-mono text-[10px] tracking-[0.14em] text-[#939fae] uppercase">
                  Social Format
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {REGIONAL_CARD_FORMATS.map((fmt) => {
                    const active = formatId === fmt.id;
                    return (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() => setFormatId(fmt.id as RegionalCardFormatId)}
                        aria-pressed={active}
                        className={`flex min-h-[42px] flex-col items-start justify-center border px-2.5 py-1.5 text-left font-mono transition-colors touch-manipulation ${
                          active
                            ? 'border-[#5ce1d4]/70 bg-[#0b2124] text-[#a7f5ec]'
                            : 'border-[#1f2b3a] bg-[#0b1017] text-[#9aa7b8] hover:border-[#33465d] hover:text-[#f0f4f8]'
                        }`}
                      >
                        <span className="text-[11px] font-semibold">{fmt.shortLabel}</span>
                        <span className="text-[9px] text-[#7e8da0]">
                          {fmt.width}×{fmt.height}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Layout Mode */}
              <div>
                <span className="block font-mono text-[10px] tracking-[0.14em] text-[#939fae] uppercase">
                  Card Layout
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setLayout('map_plus_bars')}
                    aria-pressed={layout === 'map_plus_bars'}
                    className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 border px-2.5 font-mono text-[11px] transition-colors touch-manipulation ${
                      layout === 'map_plus_bars'
                        ? 'border-[#d99b43]/75 bg-[#1b1409] text-[#f4cf8b]'
                        : 'border-[#1f2b3a] bg-[#0b1017] text-[#9aa7b8] hover:text-[#f0f4f8]'
                    }`}
                  >
                    <Globe2 className="h-3.5 w-3.5" />
                    Map + Ranks
                  </button>
                  <button
                    type="button"
                    onClick={() => setLayout('dispatch_only')}
                    aria-pressed={layout === 'dispatch_only'}
                    className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 border px-2.5 font-mono text-[11px] transition-colors touch-manipulation ${
                      layout === 'dispatch_only'
                        ? 'border-[#d99b43]/75 bg-[#1b1409] text-[#f4cf8b]'
                        : 'border-[#1f2b3a] bg-[#0b1017] text-[#9aa7b8] hover:text-[#f0f4f8]'
                    }`}
                  >
                    <ListOrdered className="h-3.5 w-3.5" />
                    Ranked Only
                  </button>
                </div>
              </div>

              {/* Metric Display Toggle: % Only vs Raw Counts */}
              <div>
                <span className="block font-mono text-[10px] tracking-[0.14em] text-[#939fae] uppercase">
                  Displayed Values
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setValueMode('percent')}
                    aria-pressed={valueMode === 'percent'}
                    className={`inline-flex min-h-[40px] items-center justify-center border px-2.5 font-mono text-[11px] transition-colors touch-manipulation ${
                      valueMode === 'percent'
                        ? 'border-[#5ce1d4]/70 bg-[#0b2124] text-[#a7f5ec]'
                        : 'border-[#1f2b3a] bg-[#0b1017] text-[#9aa7b8] hover:text-[#f0f4f8]'
                    }`}
                  >
                    % Only (Reach)
                  </button>
                  <button
                    type="button"
                    onClick={() => setValueMode('counts')}
                    aria-pressed={valueMode === 'counts'}
                    className={`inline-flex min-h-[40px] items-center justify-center border px-2.5 font-mono text-[11px] transition-colors touch-manipulation ${
                      valueMode === 'counts'
                        ? 'border-[#5ce1d4]/70 bg-[#0b2124] text-[#a7f5ec]'
                        : 'border-[#1f2b3a] bg-[#0b1017] text-[#9aa7b8] hover:text-[#f0f4f8]'
                    }`}
                  >
                    Raw Counts + %
                  </button>
                </div>
              </div>

              {/* Group By */}
              <div>
                <span className="block font-mono text-[10px] tracking-[0.14em] text-[#939fae] uppercase">
                  Regional Grouping
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {GROUP_OPTIONS.map((opt) => {
                    const active = groupBy === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setGroupBy(opt.id)}
                        aria-pressed={active}
                        className={`inline-flex min-h-[38px] items-center justify-center border px-2 font-mono text-[11px] transition-colors touch-manipulation ${
                          active
                            ? 'border-[#70c7c4]/65 bg-[#0d1c20] text-[#9ff3ea]'
                            : 'border-[#1f2b3a] bg-[#0b1017] text-[#9aa7b8] hover:text-[#f0f4f8]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Privacy rollup toggle */}
              <label className="flex cursor-pointer items-center gap-2.5 border border-[#1a2432] bg-[#0b1017] px-3 py-2 text-xs text-[#cbd5e1]">
                <input
                  type="checkbox"
                  checked={groupTinyIntoOther}
                  onChange={(e) => setGroupTinyIntoOther(e.target.checked)}
                  className="h-4 w-4 accent-[#5ce1d4]"
                />
                <span>Group single-signal hubs into &ldquo;Other&rdquo;</span>
              </label>

              {/* Editable Caption */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] tracking-[0.14em] text-[#939fae] uppercase">
                    Post Caption
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyCaption()}
                    className="inline-flex min-h-[30px] items-center gap-1 border border-[#243244] bg-[#0b1017] px-2 font-mono text-[10px] text-[#70c7c4] hover:border-[#70c7c4]"
                  >
                    {copiedCaption ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copiedCaption ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <textarea
                  value={activeCaption}
                  onChange={(e) => setCustomCaption(e.target.value)}
                  rows={3}
                  className="mt-1.5 w-full resize-none border border-[#1f2b3a] bg-[#06090f] p-2.5 font-mono text-[11px] leading-relaxed text-[#e2e8f0] focus:border-[#5ce1d4] focus:outline-none"
                />
              </div>
            </div>

            {/* Action Footer */}
            <div className="space-y-2 border-t border-[#1c2635] pt-3">
              {statusMsg && (
                <p className="font-mono text-[11px] text-[#70c7c4]" role="status">
                  {statusMsg}
                </p>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => void handleDownload()}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 border border-[#5ba4a4]/70 bg-[#0d1c1f] px-3 font-mono text-xs font-semibold text-[#9ff3ea] transition-colors hover:bg-[#5ce1d4] hover:text-[#07090d] disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  Download PNG
                </button>
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => void handleShare()}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 border border-[#d99b43]/80 bg-[#1c1408] px-3 font-mono text-xs font-semibold text-[#f4cf8b] transition-colors hover:bg-[#d99b43] hover:text-[#07090d] disabled:opacity-50"
                >
                  <Share2 className="h-4 w-4" />
                  Share Card
                </button>
              </div>
              <p className="text-center font-mono text-[10px] text-[#7e8da0]">
                Generated locally from loaded data · Zero extra database reads
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
