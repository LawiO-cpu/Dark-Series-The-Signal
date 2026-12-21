import { useEffect, useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  return isOnline;
}

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          compact
            ? 'inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap border border-[#d99b43]/60 bg-[#14110b] px-2.5 py-1 font-mono text-[10px] text-[#eab867] transition-colors touch-manipulation hover:bg-[#d99b43] hover:text-[#07090d] sm:min-h-[34px] sm:px-3 sm:py-1.5 sm:text-[11px]'
            : 'inline-flex items-center gap-2 border border-[#d99b43]/70 bg-[#14110b] px-3.5 py-1.5 font-mono text-xs text-[#eab867] transition-colors hover:bg-[#d99b43] hover:text-[#07090d]'
        }
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        Install Offline
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={
            compact
              ? 'inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap border border-[#253040] bg-[#0c1118] px-2.5 py-1 font-mono text-[10px] text-[#cbd5e1] transition-colors touch-manipulation hover:border-[#d99b43] hover:text-[#f0f4f8] sm:min-h-[34px] sm:px-3 sm:py-1.5 sm:text-[11px]'
              : 'inline-flex items-center gap-2 border border-[#253040] bg-[#0c1118] px-3.5 py-1.5 font-mono text-xs text-[#cbd5e1] hover:border-[#d99b43]'
          }
        >
          <Download className="h-3.5 w-3.5 shrink-0 text-[#d99b43]" />
          <span>Install<span className="hidden sm:inline"> on iOS</span></span>
        </button>
        {showGuide && (
          <div
            className="modal-safe-pad fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#04060a]/90"
            role="dialog"
            aria-modal="true"
            aria-labelledby="iosInstallTitle"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowGuide(false);
            }}
          >
            <div className="my-auto max-h-[calc(100dvh-1.25rem)] w-full max-w-sm space-y-4 overflow-y-auto cockpit-scroll border border-[#2c3849] bg-[#0c1118] p-4 shadow-2xl sm:p-6">
              <div className="flex items-start justify-between gap-3 border-b border-[#1f2733] pb-3">
                <div>
                  <span className="font-mono text-[10px] tracking-widest text-[#d99b43]">OFFLINE APP</span>
                  <h3 id="iosInstallTitle" className="font-display text-2xl font-semibold text-[#f0f4f8]">
                    Install Signal 1986
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close install instructions"
                  className="p-1 text-[#939fae] hover:text-[#f0f4f8]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="list-decimal space-y-2 pl-5 text-sm text-[#cbd5e1]">
                <li>Tap the <strong className="text-[#f0f4f8]">Share</strong> icon in Safari’s toolbar.</li>
                <li>Scroll down and tap <strong className="text-[#f0f4f8]">Add to Home Screen</strong>.</li>
                <li>Launch anytime with full offline save and audio support.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full border border-[#d99b43] py-2 font-mono text-xs text-[#eab867] hover:bg-[#d99b43] hover:text-[#07090d]"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator({
  compact = false,
  hidden = false,
  raised = false,
}: {
  compact?: boolean;
  hidden?: boolean;
  raised?: boolean;
}) {
  const isOnline = useOnlineStatus();
  if (isOnline || hidden) return null;

  return (
    <div
      role="status"
      style={{
        bottom: raised
          ? 'calc(6.5rem + env(safe-area-inset-bottom, 0px))'
          : 'calc(0.75rem + env(safe-area-inset-bottom, 0px))',
      }}
      className={`pointer-events-none fixed left-3 z-50 flex items-center gap-1.5 border border-[#d99b43]/60 bg-[#141008]/95 font-mono text-[#eab867] shadow-lg ${
        compact
          ? 'px-2 py-1 text-[10px] tracking-wider'
          : 'max-w-[calc(100vw-1.5rem)] px-3 py-1.5 text-[11px]'
      }`}
    >
      <WifiOff className="h-3 w-3 shrink-0" />
      <span className="truncate">
        {compact ? 'OFFLINE' : 'OFFLINE MODE · Local save & cache active'}
      </span>
    </div>
  );
}

export function PWAUpdateToast({ suppressed = false }: { suppressed?: boolean }) {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    let active = true;
    let regRef: ServiceWorkerRegistration | null = null;

    const handleUpdateFound = () => {
      const installing = regRef?.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (
          active &&
          installing.state === 'installed' &&
          navigator.serviceWorker.controller
        ) {
          setWaitingWorker(installing);
        }
      });
    };

    void navigator.serviceWorker
      .getRegistration()
      .then((reg) => {
        if (!active || !reg) return;
        regRef = reg;
        if (reg.waiting && navigator.serviceWorker.controller) {
          setWaitingWorker(reg.waiting);
        }
        reg.addEventListener('updatefound', handleUpdateFound);
      })
      .catch(() => {
        // ignore in unsupported/sandboxed iframes
      });

    return () => {
      active = false;
      regRef?.removeEventListener('updatefound', handleUpdateFound);
    };
  }, []);

  if (!waitingWorker || dismissed || suppressed) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{ top: 'calc(4rem + env(safe-area-inset-top, 0px))' }}
      className="pointer-events-none fixed inset-x-3 z-[61] flex max-w-[calc(100vw-1.5rem)] flex-wrap items-center gap-2 border border-[#70c7c4]/80 bg-[#081519]/97 px-3 py-2 font-mono text-[11px] text-[#d8f3f1] shadow-xl sm:left-auto sm:right-4 sm:gap-2.5 sm:px-3.5"
    >
      <span>NEW SIGNAL BUILD READY</span>
      <button
        type="button"
        onClick={() => {
          waitingWorker.postMessage({ type: 'SKIP_WAITING' });
          window.setTimeout(() => window.location.reload(), 180);
        }}
        className="pointer-events-auto border border-[#70c7c4] bg-[#70c7c4]/20 px-2.5 py-0.5 text-[10px] font-semibold text-[#ffffff] hover:bg-[#70c7c4] hover:text-[#07090d]"
      >
        Refresh
      </button>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Dismiss update notice"
        className="pointer-events-auto p-0.5 text-[#9fb0c2] hover:text-[#ffffff]"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
