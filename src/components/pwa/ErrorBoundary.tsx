import { Component, type ErrorInfo, type ReactNode } from 'react';
import { STORAGE_KEY_STATE } from '../../state/gameReducer';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected transmission error interrupted rendering.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) {
      console.error('[SIGNAL 1986 ErrorBoundary]', error, info.componentStack);
    }
  }

  handleExportRescueSave = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_STATE);
      if (!raw) return;
      const blob = new Blob([raw], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'signal-1986-rescue-save.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch {
      // ignore storage errors in restricted contexts
    }
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    let hasLocalSave = false;
    try {
      hasLocalSave = Boolean(localStorage.getItem(STORAGE_KEY_STATE));
    } catch {
      hasLocalSave = false;
    }

    return (
      <div className="modal-safe-pad flex min-h-dvh items-center justify-center bg-[#080c12] text-[#f1f5f9]">
        <div className="w-full max-w-lg space-y-4 border border-[#3d4d64] bg-[#0f151e] p-5 shadow-2xl sm:space-y-5 sm:p-7">
          <div className="space-y-1.5 border-b border-[#273244] pb-3 sm:pb-4">
            <p className="font-mono text-[10px] tracking-[0.2em] text-[#e8ac4e] sm:text-[11px]">
              SIGNAL INTERRUPTED · 86.6 FM
            </p>
            <h1 className="font-display text-2xl font-semibold text-[#ffffff] sm:text-3xl">
              Carrier lost its lock.
            </h1>
          </div>
          <p className="text-sm leading-relaxed text-[#b7c4d3]">
            Your investigation progress remains stored safely in local storage and the offline
            IndexedDB recovery vault. Reload the frequency to resume where you left off.
          </p>
          {this.state.message && (
            <p className="border border-[#273244] bg-[#080c12] px-3 py-2 font-mono text-[11px] text-[#93a3b7] break-words">
              {this.state.message}
            </p>
          )}
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="bg-[#e8ac4e] px-5 py-2.5 font-mono text-xs font-semibold tracking-wider text-[#07090d] hover:bg-[#f7cf80]"
            >
              RELOAD SIGNAL
            </button>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="border border-[#3d4d64] bg-[#161f2b] px-4 py-2.5 font-mono text-xs text-[#f1f5f9] hover:border-[#e8ac4e]"
            >
              TRY RESUME
            </button>
            {hasLocalSave && (
              <button
                type="button"
                onClick={this.handleExportRescueSave}
                className="border border-[#70c7c4]/60 bg-[#0b181c] px-4 py-2.5 font-mono text-xs text-[#9ee0d8] hover:bg-[#70c7c4] hover:text-[#07090d]"
              >
                BACKUP SAVE (.JSON)
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}

interface SectionBoundaryProps {
  children: ReactNode;
  label?: string;
  fallback?: ReactNode;
  resetKey?: string | number;
}

interface SectionBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Lightweight boundary for isolating WebGL viewports, lazy modals, and mini-games
 * so a single rendering failure degrades gracefully instead of blank-screening the app.
 */
export class SectionErrorBoundary extends Component<SectionBoundaryProps, SectionBoundaryState> {
  state: SectionBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): SectionBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unable to display this module.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) {
      console.error(
        `[SIGNAL 1986 SectionErrorBoundary: ${this.props.label ?? 'section'}]`,
        error,
        info.componentStack
      );
    }
  }

  componentDidUpdate(prevProps: SectionBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, message: '' });
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    if (this.props.fallback) return this.props.fallback;
    return (
      <div className="flex h-full min-h-[120px] w-full flex-col items-center justify-center gap-2 border border-[#273244] bg-[#080c12]/90 px-4 py-6 text-center">
        <p className="font-mono text-[10px] tracking-[0.18em] text-[#e8ac4e] uppercase">
          {this.props.label ?? 'Display'} Interrupted
        </p>
        <p className="max-w-sm text-xs text-[#9fb0c2]">{this.state.message}</p>
        <button
          type="button"
          onClick={() => this.setState({ hasError: false, message: '' })}
          className="mt-1 border border-[#3d4d64] bg-[#161f2b] px-3 py-1.5 font-mono text-[10px] tracking-wider text-[#e2eaf4] uppercase hover:border-[#e8ac4e]"
        >
          Retry
        </button>
      </div>
    );
  }
}
