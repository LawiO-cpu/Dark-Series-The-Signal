interface TouchControlsProps {
  canInteract: boolean;
  interactLabel?: string;
  onDirectionChange: (dir: 'left' | 'right' | 'up' | 'down', active: boolean) => void;
  onInteract: () => void;
}

export function TouchControls({
  canInteract,
  interactLabel,
  onDirectionChange,
  onInteract,
}: TouchControlsProps) {
  const bindDir = (dir: 'left' | 'right' | 'up' | 'down') => ({
    onPointerDown: () => onDirectionChange(dir, true),
    onPointerUp: () => onDirectionChange(dir, false),
    onPointerCancel: () => onDirectionChange(dir, false),
    onPointerLeave: () => onDirectionChange(dir, false),
  });

  return (
    <div
      data-stage-ui="true"
      className="pointer-events-none flex items-center gap-2 sm:hidden"
    >
      <div className="pointer-events-auto flex items-center gap-1 border border-[#1f2937] bg-[#070a0f]/88 p-1 backdrop-blur-xs">
        <button
          type="button"
          aria-label="Walk left"
          {...bindDir('left')}
          className="flex h-8 w-8 items-center justify-center border border-[#2c3849] bg-[#0c121b] font-mono text-xs text-[#e6eaef] active:border-[#eab867]"
        >
          ◀
        </button>
        <div className="flex flex-col gap-0.5">
          <button
            type="button"
            aria-label="Step deeper"
            {...bindDir('up')}
            className="flex h-3.5 w-7 items-center justify-center border border-[#2c3849] bg-[#0c121b] font-mono text-[9px] text-[#cbd5e1] active:border-[#eab867]"
          >
            ▲
          </button>
          <button
            type="button"
            aria-label="Step closer"
            {...bindDir('down')}
            className="flex h-3.5 w-7 items-center justify-center border border-[#2c3849] bg-[#0c121b] font-mono text-[9px] text-[#cbd5e1] active:border-[#eab867]"
          >
            ▼
          </button>
        </div>
        <button
          type="button"
          aria-label="Walk right"
          {...bindDir('right')}
          className="flex h-8 w-8 items-center justify-center border border-[#2c3849] bg-[#0c121b] font-mono text-xs text-[#e6eaef] active:border-[#eab867]"
        >
          ▶
        </button>
      </div>

      {canInteract && (
        <button
          type="button"
          onClick={onInteract}
          className="pointer-events-auto border border-[#eab867] bg-[#1a1308]/95 px-3 py-2 font-mono text-[11px] font-semibold text-[#f7dfad] shadow-lg"
        >
          E · {interactLabel ?? 'Inspect'}
        </button>
      )}
    </div>
  );
}
