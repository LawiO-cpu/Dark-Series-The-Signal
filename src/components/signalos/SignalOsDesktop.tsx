import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import {
  CLEARANCE_META,
  RECOVERY_CASES,
  SIGNAL_OS_APPS,
  SIGNAL_OS_THEMES,
  type SignalOsAnomalyDef,
  type SignalOsMessageDef,
  type SignalOsMessageReply,
} from '../../data/signalOsData';
import {
  buildSignalOsNotifications,
  computeClearanceLevel,
  getSignalOsState,
  getUnreadMessageCount,
  getVisibleFiles,
  pickSignalOsAnomaly,
  resolveOsTheme,
} from '../../logic/signalOsEngine';
import { soundEngine } from '../../audio/soundEngine';
import {
  ClassifiedArchivesApp,
  FileExplorerApp,
  MessagesApp,
  Terminal2App,
  type SignalOsAppContext,
} from './SignalOsCoreApps';
import {
  AudioForensicsApp,
  FileRecoveryApp,
  PhotoForensicsApp,
  SignalScannerApp,
} from './SignalOsLabApps';
import {
  NetworkMapApp,
  PersonnelDatabaseApp,
  SignalOsSettingsApp,
  SurveillanceCentreApp,
  TemporalLogbookApp,
} from './SignalOsIntelApps';
import type {
  AccessibilitySettings,
  EpisodeDef,
  GameState,
  SignalOsAppId,
  SignalOsState,
  SignalOsTheme,
} from '../../types/game';
import {
  Activity,
  AlertTriangle,
  Archive,
  ArrowLeft,
  Bell,
  Briefcase,
  Camera,
  Check,
  Clock,
  Cpu,
  FolderOpen,
  Gamepad2,
  HardDrive,
  Image as ImageIcon,
  Lock,
  LogOut,
  Mail,
  Maximize2,
  Minimize2,
  Minus,
  Network,
  Power,
  Radio,
  RotateCcw,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  Terminal as TerminalIcon,
  Users,
  Video,
  WifiOff,
  X,
} from 'lucide-react';

export interface SignalOsDesktopProps {
  state: GameState;
  episode: EpisodeDef;
  globalSettings: AccessibilitySettings;
  pendingOpenApp?: SignalOsAppId | null;
  onConsumePendingOpenApp?: () => void;
  onUpdateOs: (updater: (prev: SignalOsState) => SignalOsState) => void;
  onRunTerminalCommand: (raw: string) => void;
  onDiscoverEvidence: (evidenceId: string, sourceLabel: string) => void;
  onPinEvidence: (evidenceId: string) => void;
  onLogDiscovery: (title: string, text: string, category?: string) => void;
  onKernelAnomalyLogged?: (anom: SignalOsAnomalyDef) => void;
  onUnlockTimeline: (timelineId: string) => void;
  onReplyMessage: (msg: SignalOsMessageDef, reply: SignalOsMessageReply) => void;
  onAuthCode: (rawCode: string) => { ok: boolean; message: string };
  onUpdateHypothesis: (personId: string, text: string) => void;
  onOpenCaseFile: () => void;
  onOpenArcade: () => void;
  onClose: () => void;
}

interface OsWindowInstance {
  id: string;
  appId: SignalOsAppId;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  minimized: boolean;
  maximized: boolean;
  fullscreen: boolean;
}

const APP_ICONS: Record<SignalOsAppId, typeof FolderOpen> = {
  files: FolderOpen,
  archives: Archive,
  messages: Mail,
  terminal: TerminalIcon,
  audio: Activity,
  photo: ImageIcon,
  scanner: Radio,
  network: Network,
  recovery: HardDrive,
  surveillance: Video,
  personnel: Users,
  timelog: Clock,
  settings: Settings,
};

const SHORTCUT_MAP: Record<string, SignalOsAppId> = {
  '1': 'files',
  '2': 'archives',
  '3': 'messages',
  '4': 'terminal',
  '5': 'audio',
  '6': 'photo',
  '7': 'scanner',
  '8': 'network',
  '9': 'recovery',
  '0': 'surveillance',
  p: 'personnel',
  t: 'timelog',
  s: 'settings',
};

const THEME_CYCLE: SignalOsTheme[] = ['auto', '1986_classic', '2019_archive', '2052_recovery'];
const TASKBAR_HEIGHT = 48;

function formatClock(date: Date, frozen2333: boolean): string {
  if (frozen2333) return '23:33';
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function getIsCompactViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 768;
}

export function SignalOsDesktop({
  state,
  episode,
  globalSettings,
  pendingOpenApp,
  onConsumePendingOpenApp,
  onUpdateOs,
  onRunTerminalCommand,
  onDiscoverEvidence,
  onPinEvidence,
  onLogDiscovery,
  onKernelAnomalyLogged,
  onUnlockTimeline,
  onReplyMessage,
  onAuthCode,
  onUpdateHypothesis,
  onOpenCaseFile,
  onOpenArcade,
  onClose,
}: SignalOsDesktopProps) {
  const os = useMemo(() => getSignalOsState(state), [state]);
  const resolvedThemeId = useMemo(() => resolveOsTheme(state, episode), [state, episode]);
  const theme = SIGNAL_OS_THEMES[resolvedThemeId];
  const clearance = useMemo(() => computeClearanceLevel(state), [state]);
  const clearanceMeta = CLEARANCE_META[clearance];
  const unreadMessages = useMemo(() => getUnreadMessageCount(state), [state]);
  const notifications = useMemo(() => buildSignalOsNotifications(state), [state]);
  const pendingRecoveries = Math.max(0, RECOVERY_CASES.length - os.recoveredFileIds.length);

  const [isCompact, setIsCompact] = useState<boolean>(getIsCompactViewport);
  const [bootDone, setBootDone] = useState<boolean>(() => Boolean(os.settings.skipBoot));
  const [bootStep, setBootStep] = useState<number>(0);

  const [windows, setWindows] = useState<OsWindowInstance[]>([]);
  const [focusedWindowId, setFocusedWindowId] = useState<string | null>(null);
  const nextZRef = useRef<number>(20);
  const [focusedFileId, setFocusedFileId] = useState<string | null>(null);

  const [launcherOpen, setLauncherOpen] = useState<boolean>(false);
  const [notifOpen, setNotifOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const [activeAnomaly, setActiveAnomaly] = useState<SignalOsAnomalyDef | null>(null);
  const lastAnomalyIdRef = useRef<string | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());

  const dragStateRef = useRef<{
    kind: 'move' | 'resize';
    winId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const playUiClick = useCallback(() => {
    if (os.settings.systemSounds) {
      soundEngine.playClick();
    }
  }, [os.settings.systemSounds]);

  /* ---------------- RESPONSIVE VIEWPORT ---------------- */
  useEffect(() => {
    const onResize = () => setIsCompact(getIsCompactViewport());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  /* ---------------- CLOCK ---------------- */
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  /* ---------------- BIOS BOOT SEQUENCE ---------------- */
  const finishBoot = useCallback(() => {
    setBootDone(true);
    if (!os.bootSeen) {
      onUpdateOs((prev) => (prev.bootSeen ? prev : { ...prev, bootSeen: true }));
    }
    if (os.settings.systemSounds) {
      soundEngine.playTone(520, 0.08, 'sine', 'sfx', 0.06);
    }
  }, [onUpdateOs, os.bootSeen, os.settings.systemSounds]);

  useEffect(() => {
    if (bootDone) return;
    const fast = globalSettings.reducedMotion || os.settings.bootSpeed === 'fast' || os.bootSeen;
    const intervalMs = fast ? 140 : 280;
    const maxSteps = 7;

    if (os.settings.systemSounds) {
      soundEngine.playTone(220, 0.12, 'triangle', 'sfx', 0.05);
    }

    const id = window.setInterval(() => {
      setBootStep((prev) => {
        const next = prev + 1;
        if (next >= maxSteps) {
          window.clearInterval(id);
          window.setTimeout(() => finishBoot(), fast ? 120 : 320);
        }
        return next;
      });
    }, intervalMs);

    return () => window.clearInterval(id);
  }, [bootDone, finishBoot, globalSettings.reducedMotion, os.bootSeen, os.settings.bootSpeed, os.settings.systemSounds]);

  const handleReplayBoot = useCallback(() => {
    playUiClick();
    setLauncherOpen(false);
    setNotifOpen(false);
    setContextMenu(null);
    setBootStep(0);
    setBootDone(false);
  }, [playUiClick]);

  /* ---------------- RARE SAFE SYSTEM ANOMALIES ---------------- */
  const triggerAnomaly = useCallback(
    (manual = false) => {
      const picked = pickSignalOsAnomaly(state, lastAnomalyIdRef.current);
      lastAnomalyIdRef.current = picked.id;
      setActiveAnomaly(picked);
      if (os.settings.systemSounds) {
        soundEngine.playStaticBurst(manual ? 0.1 : 0.07);
      }
    },
    [os.settings.systemSounds, state]
  );

  useEffect(() => {
    if (!bootDone || !os.settings.interference || globalSettings.reducedMotion) return;
    const id = window.setInterval(() => {
      if (Math.random() < 0.25) {
        triggerAnomaly(false);
      }
    }, 55000);
    return () => window.clearInterval(id);
  }, [bootDone, globalSettings.reducedMotion, os.settings.interference, triggerAnomaly]);

  const handleLogAnomaly = useCallback(
    (anom: SignalOsAnomalyDef) => {
      playUiClick();
      const already = os.loggedAnomalies.includes(anom.id);
      if (!already) {
        onUpdateOs((prev) => ({
          ...prev,
          loggedAnomalies: prev.loggedAnomalies.includes(anom.id)
            ? prev.loggedAnomalies
            : [...prev.loggedAnomalies, anom.id],
        }));
        onLogDiscovery(
          `SignalOS ${anom.code}: ${anom.title}`,
          `${anom.detail} (Recorded in Temporal Logbook.)`,
          'SignalOS'
        );
        onKernelAnomalyLogged?.(anom);
        if (os.settings.systemSounds) {
          soundEngine.playDiscovery(`Logged anomaly ${anom.code}`);
        }
      }
      setActiveAnomaly(null);
    },
    [onKernelAnomalyLogged, onLogDiscovery, onUpdateOs, os.loggedAnomalies, os.settings.systemSounds, playUiClick]
  );

  /* ---------------- WINDOW MANAGER ---------------- */
  const openApp = useCallback(
    (appId: SignalOsAppId, opts?: { fileId?: string }) => {
      playUiClick();
      setLauncherOpen(false);
      setNotifOpen(false);
      setContextMenu(null);

      if (opts?.fileId) {
        setFocusedFileId(opts.fileId);
      }

      onUpdateOs((prev) => {
        const nextRecent = [appId, ...prev.recentApps.filter((a) => a !== appId)].slice(0, 6);
        return { ...prev, recentApps: nextRecent };
      });

      const targetId = `win_${appId}`;
      setFocusedWindowId(targetId);

      setWindows((prev) => {
        const existing = prev.find((w) => w.appId === appId);
        const z = ++nextZRef.current;
        if (existing) {
          return prev.map((w) =>
            w.id === existing.id ? { ...w, minimized: false, z } : w
          );
        }
        const def = SIGNAL_OS_APPS.find((a) => a.id === appId) ?? SIGNAL_OS_APPS[0];
        const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
        const vh = typeof window !== 'undefined' ? window.innerHeight - TASKBAR_HEIGHT : 720;
        const w = Math.min(def.defaultW, Math.max(480, vw - 48));
        const h = Math.min(def.defaultH, Math.max(340, vh - 56));
        const cascade = (prev.length % 6) * 28;
        const x = Math.max(16, Math.min(vw - w - 16, Math.round((vw - w) / 2) - 40 + cascade));
        const y = Math.max(48, Math.min(vh - h - 16, 56 + cascade));
        return [
          ...prev,
          { id: targetId, appId, x, y, w, h, z, minimized: false, maximized: false, fullscreen: false },
        ];
      });
    },
    [onUpdateOs, playUiClick]
  );

  /* Auto-open requested app from Terminal 2.0 `open <app>` or external trigger */
  const onConsumePendingOpenAppRef = useRef(onConsumePendingOpenApp);
  onConsumePendingOpenAppRef.current = onConsumePendingOpenApp;
  useEffect(() => {
    if (!pendingOpenApp) return;
    openApp(pendingOpenApp);
    onConsumePendingOpenAppRef.current?.();
  }, [pendingOpenApp, openApp]);

  const focusWindow = useCallback((id: string) => {
    const z = ++nextZRef.current;
    setFocusedWindowId(id);
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, minimized: false, z } : w)));
  }, []);

  const minimizeWindow = useCallback((id: string) => {
    playUiClick();
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, minimized: true, fullscreen: false } : w)));
    setFocusedWindowId((curr) => (curr === id ? null : curr));
  }, [playUiClick]);

  const toggleMaximizeWindow = useCallback((id: string) => {
    playUiClick();
    const z = ++nextZRef.current;
    setFocusedWindowId(id);
    setWindows((prev) =>
      prev.map((w) =>
        w.id === id ? { ...w, maximized: !w.maximized, fullscreen: false, z } : w
      )
    );
  }, [playUiClick]);

  const toggleFullscreenWindow = useCallback((id: string) => {
    playUiClick();
    const z = ++nextZRef.current;
    setFocusedWindowId(id);
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, fullscreen: !w.fullscreen, z } : w))
    );
  }, [playUiClick]);

  const closeWindow = useCallback((id: string) => {
    playUiClick();
    setWindows((prev) => {
      const remaining = prev.filter((w) => w.id !== id);
      if (focusedWindowId === id) {
        const nextTop = [...remaining]
          .filter((w) => !w.minimized)
          .sort((a, b) => b.z - a.z)[0];
        setFocusedWindowId(nextTop?.id ?? null);
      }
      return remaining;
    });
  }, [focusedWindowId, playUiClick]);

  /* Pointer dragging & resizing */
  const startWindowDrag = (
    e: ReactPointerEvent<HTMLElement>,
    win: OsWindowInstance,
    kind: 'move' | 'resize'
  ) => {
    if (isCompact || win.maximized || win.fullscreen) return;
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    focusWindow(win.id);
    dragStateRef.current = {
      kind,
      winId: win.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: win.x,
      origY: win.y,
      origW: win.w,
      origH: win.h,
    };
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragStateRef.current;
      if (!d) return;
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      const vw = window.innerWidth;
      const vh = window.innerHeight - TASKBAR_HEIGHT;

      setWindows((prev) =>
        prev.map((w) => {
          if (w.id !== d.winId) return w;
          if (d.kind === 'move') {
            const nx = Math.max(-w.w + 140, Math.min(vw - 140, d.origX + dx));
            const ny = Math.max(0, Math.min(vh - 38, d.origY + dy));
            return { ...w, x: nx, y: ny };
          }
          const nw = Math.max(460, Math.min(vw - w.x - 8, d.origW + dx));
          const nh = Math.max(320, Math.min(vh - w.y - 8, d.origH + dy));
          return { ...w, w: nw, h: nh };
        })
      );
    };
    const onUp = () => {
      dragStateRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  /* ---------------- KEYBOARD SHORTCUTS ---------------- */
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!bootDone) {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
          e.preventDefault();
          finishBoot();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setNotifOpen(false);
        setContextMenu(null);
        setLauncherOpen((prev) => {
          const next = !prev;
          if (next) {
            window.setTimeout(() => searchInputRef.current?.focus(), 20);
          }
          return next;
        });
        return;
      }

      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const target = SHORTCUT_MAP[e.key.toLowerCase()];
        if (target) {
          e.preventDefault();
          openApp(target);
          return;
        }
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        if (contextMenu) {
          setContextMenu(null);
          return;
        }
        if (launcherOpen) {
          setLauncherOpen(false);
          return;
        }
        if (notifOpen) {
          setNotifOpen(false);
          return;
        }
        if (activeAnomaly) {
          setActiveAnomaly(null);
          return;
        }
        const top = [...windows].filter((w) => !w.minimized).sort((a, b) => b.z - a.z)[0];
        if (top) {
          if (top.fullscreen) {
            toggleFullscreenWindow(top.id);
          } else {
            closeWindow(top.id);
          }
          return;
        }
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeAnomaly,
    bootDone,
    closeWindow,
    contextMenu,
    finishBoot,
    launcherOpen,
    notifOpen,
    onClose,
    openApp,
    toggleFullscreenWindow,
    windows,
  ]);

  /* ---------------- GLOBAL SEARCH ---------------- */
  const visibleFiles = useMemo(() => getVisibleFiles(state), [state]);
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { apps: SIGNAL_OS_APPS, files: [] as typeof visibleFiles };
    const apps = SIGNAL_OS_APPS.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.shortLabel.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
    );
    const files = visibleFiles
      .filter(
        ({ file, locked }) =>
          file.name.toLowerCase().includes(q) ||
          file.metadataNote.toLowerCase().includes(q) ||
          file.dir.toLowerCase().includes(q) ||
          file.category.toLowerCase().includes(q) ||
          file.author.toLowerCase().includes(q) ||
          (!locked && file.content.toLowerCase().includes(q))
      )
      .slice(0, 8);
    return { apps, files };
  }, [searchQuery, visibleFiles]);

  /* ---------------- CYCLE THEME ---------------- */
  const handleCycleTheme = useCallback(() => {
    playUiClick();
    onUpdateOs((prev) => {
      const idx = THEME_CYCLE.indexOf(prev.settings.theme);
      const next = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
      return { ...prev, settings: { ...prev.settings, theme: next } };
    });
  }, [onUpdateOs, playUiClick]);

  const handleSetTheme = useCallback(
    (next: SignalOsTheme) => {
      playUiClick();
      onUpdateOs((prev) => ({ ...prev, settings: { ...prev.settings, theme: next } }));
      setContextMenu(null);
    },
    [onUpdateOs, playUiClick]
  );

  /* ---------------- SHARED APP CONTEXT ---------------- */
  const appCtx: SignalOsAppContext = useMemo(
    () => ({
      state,
      os,
      episode,
      theme,
      globalSettings,
      focusedFileId,
      onClearFocusedFile: () => setFocusedFileId(null),
      onOpenApp: openApp,
      onUpdateOs,
      onRunTerminalCommand,
      onDiscoverEvidence,
      onPinEvidence,
      onLogDiscovery,
      onUnlockTimeline,
      onReplyMessage,
      onAuthCode,
      onUpdateHypothesis,
      onOpenCaseFile: () => {
        onClose();
        onOpenCaseFile();
      },
      onOpenArcade: () => {
        onClose();
        onOpenArcade();
      },
      onReplayBoot: handleReplayBoot,
      playUiClick,
    }),
    [
      episode,
      focusedFileId,
      globalSettings,
      handleReplayBoot,
      onAuthCode,
      onClose,
      onDiscoverEvidence,
      onLogDiscovery,
      onOpenArcade,
      onOpenCaseFile,
      onPinEvidence,
      onReplyMessage,
      onRunTerminalCommand,
      onUnlockTimeline,
      onUpdateHypothesis,
      onUpdateOs,
      openApp,
      os,
      playUiClick,
      state,
      theme,
    ]
  );

  const renderAppBody = (appId: SignalOsAppId): ReactNode => {
    switch (appId) {
      case 'files':
        return <FileExplorerApp ctx={appCtx} />;
      case 'archives':
        return <ClassifiedArchivesApp ctx={appCtx} />;
      case 'messages':
        return <MessagesApp ctx={appCtx} />;
      case 'terminal':
        return <Terminal2App ctx={appCtx} />;
      case 'audio':
        return <AudioForensicsApp ctx={appCtx} />;
      case 'photo':
        return <PhotoForensicsApp ctx={appCtx} />;
      case 'scanner':
        return <SignalScannerApp ctx={appCtx} />;
      case 'recovery':
        return <FileRecoveryApp ctx={appCtx} />;
      case 'network':
        return <NetworkMapApp ctx={appCtx} />;
      case 'surveillance':
        return <SurveillanceCentreApp ctx={appCtx} />;
      case 'personnel':
        return <PersonnelDatabaseApp ctx={appCtx} />;
      case 'timelog':
        return <TemporalLogbookApp ctx={appCtx} />;
      case 'settings':
        return <SignalOsSettingsApp ctx={appCtx} />;
    }
  };

  const activeMobileWin = useMemo(() => {
    if (!isCompact) return null;
    const open = windows.filter((w) => !w.minimized);
    if (open.length === 0) return null;
    return open.find((w) => w.id === focusedWindowId) ?? [...open].sort((a, b) => b.z - a.z)[0];
  }, [focusedWindowId, isCompact, windows]);

  const anyFullscreen = windows.some((w) => !w.minimized && w.fullscreen);
  const textScaleClass =
    os.settings.textSize === 'lg'
      ? 'text-[15px]'
      : os.settings.textSize === 'sm'
        ? 'text-[12px]'
        : 'text-[13px]';
  const crtAlpha = Math.max(0, Math.min(1, os.settings.crtIntensity / 100));
  const spoofUser = activeAnomaly?.spoofUser;
  const clockFrozen = Boolean(activeAnomaly?.freezeClockAt2333);
  const activeUserLabel = spoofUser ?? `${(state.playerName || 'INVESTIGATOR').toUpperCase()} [${episode.year}]`;

  const bootLines = [
    `${theme.bootBanner}`,
    `BUILD TAG ........... ${theme.buildTag}`,
    `WORKSTATION ......... BLACKWOOD-TERM-04 // ISOLATED LOCAL BUS`,
    `MEMORY CHECK ........ 640K BASE OK // 2048K EXTENDED OK`,
    `CARRIER RELAY ....... 86.6 MHz PASSIVE LOOP (OFFLINE MESH)`,
    `CLEARANCE VERIFY .... ${clearanceMeta.code} (${clearanceMeta.label.toUpperCase()})`,
    `MOUNTING VFS ........ /SIGNAL_OS [11 DIRECTORIES READY]`,
    resolvedThemeId === '2052_recovery'
      ? `INTEGRITY NOTICE .... 33-YEAR CHECKSUM DRIFT · SAFE-MODE ACTIVE`
      : `INTEGRITY CHECK ..... NOMINAL · ZERO EXTERNAL SOCKETS`,
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="SignalOS 2.0 Desktop Environment"
      className={`fixed inset-0 z-50 flex flex-col overflow-hidden font-mono select-none ${textScaleClass}`}
      style={{
        backgroundColor: theme.bgDesktop,
        color: theme.textPrimary,
        filter: os.settings.highContrast ? 'contrast(1.18) saturate(1.1)' : undefined,
      }}
      onClick={() => {
        if (contextMenu) setContextMenu(null);
      }}
    >
      {/* Subtle architectural phosphor grid background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `linear-gradient(${theme.desktopGridTint} 1px, transparent 1px), linear-gradient(90deg, ${theme.desktopGridTint} 1px, transparent 1px), radial-gradient(circle at 78% 18%, ${theme.accentSoft}, transparent 52%)`,
          backgroundSize: '36px 36px, 36px 36px, 100% 100%',
        }}
      />

      {/* Restrained CRT scanlines */}
      {os.settings.scanlines && crtAlpha > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[90]"
          style={{
            opacity: 0.16 * crtAlpha,
            backgroundImage:
              'repeating-linear-gradient(0deg, rgba(0,0,0,0.65) 0px, rgba(0,0,0,0.65) 1px, transparent 1px, transparent 3px)',
          }}
        />
      )}

      {/* Subtle monitor bezel vignette / curvature feel */}
      {crtAlpha > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[91]"
          style={{
            boxShadow: `inset 0 0 ${Math.round(72 * crtAlpha)}px rgba(0,0,0,${(0.72 * crtAlpha).toFixed(2)}), inset 0 0 2px ${theme.borderHex}`,
          }}
        />
      )}

      {/* ========================= BIOS BOOT OVERLAY ========================= */}
      {!bootDone && (
        <div
          className="absolute inset-0 z-[95] flex flex-col items-center justify-center p-6"
          style={{ backgroundColor: theme.bgDesktop }}
        >
          <div
            className="w-full max-w-2xl border p-6 sm:p-8"
            style={{
              backgroundColor: theme.bgWindow,
              borderColor: theme.borderHex,
              boxShadow: `0 0 40px ${theme.accentSoft}`,
            }}
          >
            <div className="mb-4 flex items-center justify-between gap-4 border-b pb-3" style={{ borderColor: theme.borderHex }}>
              <div className="flex items-center gap-2.5">
                <Cpu className="h-5 w-5" style={{ color: theme.accentHex }} />
                <div>
                  <p className="text-xs font-bold tracking-[0.22em]" style={{ color: theme.accentHex }}>
                    SIGNAL_OS 2.0 // BIOS INIT
                  </p>
                  <p className="text-[11px]" style={{ color: theme.textMuted }}>
                    {theme.name} · {theme.eraLabel}
                  </p>
                </div>
              </div>
              <span
                className="border px-2 py-0.5 text-[10px] tracking-[0.18em]"
                style={{ borderColor: theme.borderHex, color: theme.secondaryHex }}
              >
                OFFLINE
              </span>
            </div>

            <div className="min-h-[190px] space-y-1.5 text-xs leading-relaxed">
              {bootLines.slice(0, bootStep + 1).map((line, i) => (
                <p
                  key={i}
                  style={{
                    color:
                      i === 0
                        ? theme.accentHex
                        : line.includes('DRIFT')
                          ? '#f29f78'
                          : theme.textPrimary,
                  }}
                >
                  <span style={{ color: theme.textMuted }}>[{String(i + 1).padStart(2, '0')}]</span>{' '}
                  {line}
                </p>
              ))}
              {bootStep < bootLines.length - 1 && (
                <p className="animate-pulse text-xs" style={{ color: theme.accentHex }}>
                  _
                </p>
              )}
            </div>

            <div className="mt-5">
              <div className="mb-1.5 flex items-center justify-between text-[10px] tracking-[0.16em]" style={{ color: theme.textMuted }}>
                <span>MOUNTING WORKSTATION</span>
                <span>{Math.min(100, Math.round(((bootStep + 1) / 7) * 100))}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden border" style={{ borderColor: theme.borderHex, backgroundColor: theme.bgPanel }}>
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width: `${Math.min(100, Math.round(((bootStep + 1) / 7) * 100))}%`,
                    backgroundColor: theme.accentHex,
                  }}
                />
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-2">
              <p className="text-[10px]" style={{ color: theme.textMuted }}>
                Fictional local terminal · Zero network connections · Press Enter to skip
              </p>
              <button
                type="button"
                onClick={finishBoot}
                className="border px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.16em] transition hover:brightness-110"
                style={{
                  borderColor: theme.accentHex,
                  backgroundColor: theme.accentSoft,
                  color: theme.accentHex,
                }}
              >
                SKIP BOOT [ENTER]
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================= WORKSPACE AREA ========================= */}
      <div
        className="relative flex-1 overflow-hidden"
        onContextMenu={(e) => {
          if (isCompact) return;
          if ((e.target as HTMLElement).closest('[data-os-window="true"]')) return;
          e.preventDefault();
          const mx = Math.min(window.innerWidth - 230, Math.max(8, e.clientX));
          const my = Math.min(window.innerHeight - TASKBAR_HEIGHT - 270, Math.max(8, e.clientY));
          setContextMenu({ x: mx, y: my });
          setLauncherOpen(false);
          setNotifOpen(false);
        }}
      >
        {/* Top subtle workstation strip */}
        {!anyFullscreen && (
          <header
            className="relative z-10 flex items-center justify-between gap-2 border-b px-3 py-1.5 sm:px-4"
            style={{
              backgroundColor: `${theme.bgWindow}d9`,
              borderColor: theme.borderHex,
            }}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className="h-2 w-2 shrink-0"
                style={{ backgroundColor: theme.accentHex, boxShadow: `0 0 8px ${theme.accentHex}` }}
              />
              <span className="truncate text-[11px] font-bold tracking-[0.2em]" style={{ color: theme.accentHex }}>
                {theme.name.toUpperCase()}
              </span>
              <span className="hidden text-[10px] tracking-[0.12em] sm:inline" style={{ color: theme.textMuted }}>
                · {episode.code} ({episode.year}) · {theme.buildTag}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <span
                className="hidden items-center gap-1.5 text-[10px] tracking-[0.12em] md:inline-flex"
                style={{ color: spoofUser ? '#f29f78' : theme.textMuted }}
              >
                <Shield className="h-3 w-3" style={{ color: spoofUser ? '#f29f78' : theme.secondaryHex }} />
                {activeUserLabel}
              </span>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 border px-2.5 py-1 text-[10px] font-semibold tracking-[0.16em] transition hover:brightness-125"
                style={{
                  borderColor: theme.borderHex,
                  backgroundColor: theme.bgPanel,
                  color: theme.textPrimary,
                }}
                title="Return to Investigation (Esc)"
              >
                <LogOut className="h-3 w-3" style={{ color: theme.accentHex }} />
                <span>RETURN</span>
              </button>
            </div>
          </header>
        )}

        {/* Desktop Icons + Telemetry Card */}
        <div className="relative z-0 flex h-[calc(100%-36px)] w-full flex-col justify-between overflow-y-auto p-3 sm:p-5 lg:flex-row lg:items-start lg:gap-6">
          {/* 13 Interactive Desktop App Icons */}
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 lg:flex lg:max-h-full lg:max-w-[540px] lg:flex-wrap lg:content-start lg:gap-3">
            {SIGNAL_OS_APPS.map((app) => {
              const Icon = APP_ICONS[app.id];
              const isOpen = windows.some((w) => w.appId === app.id);
              const badgeCount =
                app.id === 'messages'
                  ? unreadMessages
                  : app.id === 'recovery'
                    ? pendingRecoveries
                    : 0;

              return (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => openApp(app.id)}
                  className="group relative flex flex-col items-center gap-1.5 border border-transparent p-2.5 text-center transition focus:outline-none lg:w-[96px]"
                  style={{
                    backgroundColor: isOpen ? theme.accentSoft : 'transparent',
                    borderColor: isOpen ? `${theme.accentHex}55` : 'transparent',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = `${theme.accentHex}88`;
                    e.currentTarget.style.backgroundColor = theme.accentSoft;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = isOpen ? `${theme.accentHex}55` : 'transparent';
                    e.currentTarget.style.backgroundColor = isOpen ? theme.accentSoft : 'transparent';
                  }}
                  title={`${app.title} (${app.shortcut}) — ${app.description}`}
                >
                  <div
                    className="relative flex h-11 w-11 items-center justify-center border transition group-hover:scale-[1.03]"
                    style={{
                      backgroundColor: theme.bgPanel,
                      borderColor: isOpen ? theme.accentHex : theme.borderHex,
                      boxShadow: isOpen ? `0 0 12px ${theme.accentSoft}` : undefined,
                    }}
                  >
                    <Icon className="h-5 w-5" style={{ color: theme.accentHex }} />
                    {badgeCount > 0 && (
                      <span
                        className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center px-1 text-[10px] font-bold"
                        style={{
                          backgroundColor: app.id === 'messages' ? theme.accentHex : theme.secondaryHex,
                          color: theme.bgDesktop,
                        }}
                      >
                        {badgeCount}
                      </span>
                    )}
                  </div>
                  <span
                    className="line-clamp-2 text-[11px] font-medium leading-tight tracking-wide"
                    style={{ color: theme.textPrimary }}
                  >
                    {app.shortLabel}
                  </span>
                  <span
                    className="hidden text-[10px] opacity-60 group-hover:opacity-100 lg:inline"
                    style={{ color: theme.textMuted }}
                  >
                    {app.shortcut}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right-side Workstation Status Card (desktop lg+ background widget) */}
          <aside
            className="mt-4 w-full shrink-0 border p-4 lg:mt-0 lg:w-[300px]"
            style={{
              backgroundColor: `${theme.bgWindow}e6`,
              borderColor: theme.borderHex,
            }}
          >
            <div className="mb-3 flex items-center justify-between border-b pb-2" style={{ borderColor: theme.borderHex }}>
              <div>
                <p className="text-[10px] tracking-[0.2em]" style={{ color: theme.textMuted }}>
                  STATION BRIEFING
                </p>
                <p className="text-xs font-bold tracking-[0.12em]" style={{ color: theme.accentHex }}>
                  BLACKWOOD-TERM-04
                </p>
              </div>
              <span
                className="border px-2 py-0.5 text-[10px] font-bold tracking-[0.14em]"
                style={{
                  borderColor: theme.accentHex,
                  backgroundColor: theme.accentSoft,
                  color: theme.accentHex,
                }}
              >
                {clearanceMeta.code}
              </span>
            </div>

            <p className="mb-3 text-[11px] leading-relaxed" style={{ color: theme.textMuted }}>
              {theme.tagline}. All files, messages, and forensic findings sync directly with your Case File &amp; Character Intelligence memory.
            </p>

            <div className="mb-3 grid grid-cols-2 gap-2 text-[11px]">
              <div className="border p-2" style={{ borderColor: theme.borderHex, backgroundColor: theme.bgPanel }}>
                <p className="text-[10px]" style={{ color: theme.textMuted }}>CLEARANCE</p>
                <p className="truncate font-semibold" style={{ color: theme.textPrimary }}>{clearanceMeta.label}</p>
              </div>
              <div className="border p-2" style={{ borderColor: theme.borderHex, backgroundColor: theme.bgPanel }}>
                <p className="text-[10px]" style={{ color: theme.textMuted }}>CARRIER</p>
                <p className="font-semibold" style={{ color: theme.secondaryHex }}>86.6 MHz</p>
              </div>
              <div className="border p-2" style={{ borderColor: theme.borderHex, backgroundColor: theme.bgPanel }}>
                <p className="text-[10px]" style={{ color: theme.textMuted }}>GHOSTMAIL</p>
                <p className="font-semibold" style={{ color: unreadMessages > 0 ? theme.accentHex : theme.textPrimary }}>
                  {unreadMessages} unread
                </p>
              </div>
              <div className="border p-2" style={{ borderColor: theme.borderHex, backgroundColor: theme.bgPanel }}>
                <p className="text-[10px]" style={{ color: theme.textMuted }}>SECTORS</p>
                <p className="font-semibold" style={{ color: theme.textPrimary }}>
                  {os.recoveredFileIds.length} / {RECOVERY_CASES.length} restored
                </p>
              </div>
              <div className="border p-2" style={{ borderColor: theme.borderHex, backgroundColor: theme.bgPanel }}>
                <p className="text-[10px]" style={{ color: theme.textMuted }}>EVIDENCE</p>
                <p className="font-semibold" style={{ color: theme.textPrimary }}>
                  {state.discoveredEvidence.length} synced
                </p>
              </div>
              <div className="border p-2" style={{ borderColor: theme.borderHex, backgroundColor: theme.bgPanel }}>
                <p className="text-[10px]" style={{ color: theme.textMuted }}>ANOMALIES</p>
                <p className="font-semibold" style={{ color: theme.textPrimary }}>
                  {os.loggedAnomalies.length} logged
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => openApp('terminal')}
                className="flex w-full items-center justify-between border px-3 py-1.5 text-[11px] font-semibold transition hover:brightness-110"
                style={{
                  borderColor: theme.accentHex,
                  backgroundColor: theme.accentSoft,
                  color: theme.accentHex,
                }}
              >
                <span className="inline-flex items-center gap-2">
                  <TerminalIcon className="h-3.5 w-3.5" />
                  Open Terminal 2.0
                </span>
                <span className="text-[10px] opacity-80">Alt+4</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLauncherOpen(true);
                  window.setTimeout(() => searchInputRef.current?.focus(), 20);
                }}
                className="flex w-full items-center justify-between border px-3 py-1.5 text-[11px] transition hover:brightness-110"
                style={{
                  borderColor: theme.borderHex,
                  backgroundColor: theme.bgPanel,
                  color: theme.textPrimary,
                }}
              >
                <span className="inline-flex items-center gap-2">
                  <Search className="h-3.5 w-3.5" style={{ color: theme.secondaryHex }} />
                  Search Apps &amp; Files
                </span>
                <span className="text-[10px]" style={{ color: theme.textMuted }}>Ctrl+K</span>
              </button>
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCaseFile();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 border px-2 py-1.5 text-[10px] font-medium tracking-wider transition hover:brightness-125"
                  style={{
                    borderColor: theme.borderHex,
                    backgroundColor: theme.bgPanel,
                    color: theme.textPrimary,
                  }}
                >
                  <Briefcase className="h-3 w-3" style={{ color: theme.accentHex }} />
                  CASE FILE
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenArcade();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 border px-2 py-1.5 text-[10px] font-medium tracking-wider transition hover:brightness-125"
                  style={{
                    borderColor: theme.borderHex,
                    backgroundColor: theme.bgPanel,
                    color: theme.textPrimary,
                  }}
                >
                  <Gamepad2 className="h-3 w-3" style={{ color: theme.secondaryHex }} />
                  ARCADE
                </button>
              </div>
            </div>

            <p className="mt-3 hidden text-[10px] lg:block" style={{ color: theme.textMuted }}>
              Tip: Right-click the desktop to switch era themes or trigger a kernel check.
            </p>
          </aside>
        </div>

        {/* ========================= FLOATING WINDOWS (DESKTOP md+) ========================= */}
        {!isCompact &&
          windows.map((win) => {
            if (win.minimized) return null;
            const def = SIGNAL_OS_APPS.find((a) => a.id === win.appId) ?? SIGNAL_OS_APPS[0];
            const Icon = APP_ICONS[win.appId];
            const isFocused = focusedWindowId === win.id;

            const styleObj = win.fullscreen
              ? { left: 0, top: 0, width: '100%', height: '100%', zIndex: 75 }
              : win.maximized
                ? { left: 0, top: 36, width: '100%', height: 'calc(100% - 36px)', zIndex: win.z }
                : { left: win.x, top: win.y, width: win.w, height: win.h, zIndex: win.z };

            return (
              <section
                key={win.id}
                data-os-window="true"
                aria-label={def.title}
                onPointerDown={() => {
                  if (!isFocused) focusWindow(win.id);
                }}
                className="absolute flex flex-col overflow-hidden border shadow-2xl"
                style={{
                  ...styleObj,
                  backgroundColor: theme.bgWindow,
                  borderColor: isFocused ? theme.accentHex : theme.borderHex,
                  boxShadow: isFocused
                    ? `0 18px 48px rgba(0,0,0,0.72), 0 0 0 1px ${theme.accentSoft}`
                    : '0 10px 28px rgba(0,0,0,0.55)',
                }}
              >
                {/* Draggable Titlebar */}
                <div
                  onPointerDown={(e) => startWindowDrag(e, win, 'move')}
                  onDoubleClick={() => toggleMaximizeWindow(win.id)}
                  className="flex h-9 shrink-0 cursor-grab items-center justify-between gap-2 border-b px-3 active:cursor-grabbing"
                  style={{
                    backgroundColor: isFocused ? theme.bgPanel : theme.bgWindow,
                    borderColor: theme.borderHex,
                  }}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Icon
                      className="h-3.5 w-3.5 shrink-0"
                      style={{ color: isFocused ? theme.accentHex : theme.textMuted }}
                    />
                    <span
                      className="truncate text-[11px] font-bold tracking-[0.14em]"
                      style={{ color: isFocused ? theme.textPrimary : theme.textMuted }}
                    >
                      {def.title.toUpperCase()}
                    </span>
                    <span className="hidden text-[10px] xl:inline" style={{ color: theme.textMuted }}>
                      · {def.shortcut}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => minimizeWindow(win.id)}
                      className="flex h-6 w-6 items-center justify-center border border-transparent transition hover:border-current"
                      style={{ color: theme.textMuted }}
                      title="Minimize"
                      aria-label={`Minimize ${def.title}`}
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleMaximizeWindow(win.id)}
                      className="flex h-6 w-6 items-center justify-center border border-transparent transition hover:border-current"
                      style={{ color: theme.textMuted }}
                      title={win.maximized ? 'Restore' : 'Maximize'}
                      aria-label={win.maximized ? `Restore ${def.title}` : `Maximize ${def.title}`}
                    >
                      {win.maximized ? <Minimize2 className="h-3 w-3" /> : <Maximize2 className="h-3 w-3" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFullscreenWindow(win.id)}
                      className="flex h-6 items-center justify-center border border-transparent px-1.5 text-[10px] tracking-wider transition hover:border-current"
                      style={{ color: win.fullscreen ? theme.accentHex : theme.textMuted }}
                      title={win.fullscreen ? 'Exit Fullscreen' : 'Fullscreen Mode'}
                    >
                      FS
                    </button>
                    <button
                      type="button"
                      onClick={() => closeWindow(win.id)}
                      className="flex h-6 w-6 items-center justify-center border border-transparent transition hover:bg-red-500/20 hover:text-red-300"
                      style={{ color: theme.textMuted }}
                      title="Close"
                      aria-label={`Close ${def.title}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* App Content */}
                <div className="relative min-h-0 flex-1 overflow-auto select-text">
                  {renderAppBody(win.appId)}
                </div>

                {/* Resize Handle (bottom-right) */}
                {!win.maximized && !win.fullscreen && (
                  <div
                    onPointerDown={(e) => startWindowDrag(e, win, 'resize')}
                    className="absolute bottom-0 right-0 z-20 flex h-4 w-4 cursor-nwse-resize items-end justify-end p-0.5"
                    title="Drag to resize"
                    aria-hidden="true"
                  >
                    <span
                      className="block h-2.5 w-2.5 border-b-2 border-r-2 opacity-60 hover:opacity-100"
                      style={{ borderColor: theme.accentHex }}
                    />
                  </div>
                )}
              </section>
            );
          })}

        {/* ========================= MOBILE FULL-SCREEN VIEW (<768px) ========================= */}
        {isCompact && activeMobileWin && (
          <section
            data-os-window="true"
            className="absolute inset-0 z-40 flex flex-col overflow-hidden"
            style={{ backgroundColor: theme.bgWindow }}
          >
            {(() => {
              const def = SIGNAL_OS_APPS.find((a) => a.id === activeMobileWin.appId) ?? SIGNAL_OS_APPS[0];
              const Icon = APP_ICONS[activeMobileWin.appId];
              return (
                <>
                  <div
                    className="flex h-11 shrink-0 items-center justify-between gap-2 border-b px-3"
                    style={{ backgroundColor: theme.bgPanel, borderColor: theme.borderHex }}
                  >
                    <button
                      type="button"
                      onClick={() => minimizeWindow(activeMobileWin.id)}
                      className="inline-flex items-center gap-1.5 border px-2 py-1 text-[10px] font-semibold tracking-wider"
                      style={{ borderColor: theme.borderHex, color: theme.accentHex }}
                    >
                      <ArrowLeft className="h-3 w-3" />
                      DESKTOP
                    </button>
                    <div className="flex min-w-0 items-center gap-1.5">
                      <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: theme.accentHex }} />
                      <span className="truncate text-[11px] font-bold tracking-[0.12em]">
                        {def.shortLabel.toUpperCase()}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => closeWindow(activeMobileWin.id)}
                      className="flex h-7 w-7 items-center justify-center border"
                      style={{ borderColor: theme.borderHex, color: theme.textMuted }}
                      aria-label={`Close ${def.title}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="min-h-0 flex-1 overflow-auto select-text">
                    {renderAppBody(activeMobileWin.appId)}
                  </div>
                </>
              );
            })()}
          </section>
        )}

        {/* ========================= RARE SYSTEM ANOMALY BANNER ========================= */}
        {activeAnomaly && (
          <div
            role="status"
            className="absolute right-3 top-12 z-[82] w-[min(360px,calc(100%-24px))] border p-3.5 shadow-2xl"
            style={{
              backgroundColor: theme.bgPanel,
              borderColor: '#e38d66',
              boxShadow: '0 0 28px rgba(227, 141, 102, 0.28)',
            }}
          >
            <div className="mb-1.5 flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#f29f78]" />
                <div>
                  <p className="text-[10px] font-bold tracking-[0.18em] text-[#f29f78]">
                    KERNEL ANOMALY // {activeAnomaly.code}
                  </p>
                  <p className="text-xs font-bold" style={{ color: theme.textPrimary }}>
                    {activeAnomaly.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveAnomaly(null)}
                className="p-0.5 opacity-70 hover:opacity-100"
                aria-label="Dismiss anomaly alert"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mb-3 text-[11px] leading-relaxed" style={{ color: theme.textMuted }}>
              {activeAnomaly.detail}
            </p>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px]" style={{ color: theme.textMuted }}>
                ERA: {activeAnomaly.yearTag} · NON-DESTRUCTIVE
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleLogAnomaly(activeAnomaly)}
                  className="inline-flex items-center gap-1 border px-2.5 py-1 text-[10px] font-bold tracking-wider transition hover:brightness-110"
                  style={{
                    borderColor: theme.accentHex,
                    backgroundColor: theme.accentSoft,
                    color: theme.accentHex,
                  }}
                >
                  <Check className="h-3 w-3" />
                  {os.loggedAnomalies.includes(activeAnomaly.id) ? 'LOGGED' : 'LOG TO TIMELOG'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================= DESKTOP CONTEXT MENU ========================= */}
        {contextMenu && (
          <div
            className="absolute z-[85] w-56 border py-1 text-[11px] shadow-2xl"
            style={{
              left: contextMenu.x,
              top: contextMenu.y,
              backgroundColor: theme.bgPanel,
              borderColor: theme.accentHex,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => openApp('files')}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left transition hover:bg-white/5"
            >
              <FolderOpen className="h-3.5 w-3.5" style={{ color: theme.accentHex }} />
              Open File Explorer
            </button>
            <button
              type="button"
              onClick={() => openApp('terminal')}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left transition hover:bg-white/5"
            >
              <TerminalIcon className="h-3.5 w-3.5" style={{ color: theme.accentHex }} />
              Open Terminal 2.0
            </button>
            <button
              type="button"
              onClick={() => openApp('messages')}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left transition hover:bg-white/5"
            >
              <Mail className="h-3.5 w-3.5" style={{ color: theme.accentHex }} />
              Open GhostMail Relay
            </button>
            <div className="my-1 border-t" style={{ borderColor: theme.borderHex }} />
            <p className="px-3 py-1 text-[10px] tracking-[0.16em]" style={{ color: theme.textMuted }}>
              ERA THEME
            </p>
            {(
              [
                ['auto', 'Auto (Follow Episode)'],
                ['1986_classic', '1986 — Classic (Amber)'],
                ['2019_archive', '2019 — Archive (Teal)'],
                ['2052_recovery', '2052 — Recovery (Copper)'],
              ] as [SignalOsTheme, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => handleSetTheme(id)}
                className="flex w-full items-center justify-between px-3 py-1 text-left transition hover:bg-white/5"
                style={{ color: os.settings.theme === id ? theme.accentHex : theme.textPrimary }}
              >
                <span>{label}</span>
                {os.settings.theme === id && <Check className="h-3 w-3" />}
              </button>
            ))}
            <div className="my-1 border-t" style={{ borderColor: theme.borderHex }} />
            <button
              type="button"
              onClick={() => {
                setContextMenu(null);
                triggerAnomaly(true);
              }}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left transition hover:bg-white/5"
            >
              <Camera className="h-3.5 w-3.5" style={{ color: theme.secondaryHex }} />
              Run Kernel Anomaly Check
            </button>
            <button
              type="button"
              onClick={handleReplayBoot}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left transition hover:bg-white/5"
            >
              <RotateCcw className="h-3.5 w-3.5" style={{ color: theme.textMuted }} />
              Replay BIOS Boot
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left transition hover:bg-white/5"
              style={{ color: theme.accentHex }}
            >
              <Power className="h-3.5 w-3.5" />
              Return to Investigation
            </button>
          </div>
        )}

        {/* ========================= APP LAUNCHER & GLOBAL SEARCH ========================= */}
        {launcherOpen && (
          <div
            className="absolute bottom-2 left-2 z-[84] flex max-h-[min(560px,calc(100%-16px))] w-[min(440px,calc(100%-16px))] flex-col overflow-hidden border shadow-2xl"
            style={{
              backgroundColor: theme.bgWindow,
              borderColor: theme.accentHex,
              boxShadow: `0 18px 48px rgba(0,0,0,0.82), 0 0 24px ${theme.accentSoft}`,
            }}
          >
            <div className="border-b p-3" style={{ backgroundColor: theme.bgPanel, borderColor: theme.borderHex }}>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-bold tracking-[0.2em]" style={{ color: theme.accentHex }}>
                  SIGNAL_OS LAUNCHER
                </span>
                <span className="text-[10px]" style={{ color: theme.textMuted }}>
                  {clearanceMeta.code} · {clearanceMeta.label}
                </span>
              </div>
              <div
                className="flex items-center gap-2 border px-2.5 py-1.5"
                style={{ borderColor: theme.borderHex, backgroundColor: theme.bgDesktop }}
              >
                <Search className="h-3.5 w-3.5 shrink-0" style={{ color: theme.accentHex }} />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search apps, files, keywords (e.g. 1953, 86.6)..."
                  className="w-full bg-transparent text-xs outline-none placeholder:opacity-50"
                  style={{ color: theme.textPrimary }}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="opacity-70 hover:opacity-100"
                    aria-label="Clear search"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
              {/* Recently Accessed Apps */}
              {!searchQuery && os.recentApps.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[10px] font-bold tracking-[0.18em]" style={{ color: theme.textMuted }}>
                    RECENT APPLICATIONS
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {os.recentApps.map((aid) => {
                      const app = SIGNAL_OS_APPS.find((a) => a.id === aid);
                      if (!app) return null;
                      const Icon = APP_ICONS[aid];
                      return (
                        <button
                          key={aid}
                          type="button"
                          onClick={() => openApp(aid)}
                          className="inline-flex items-center gap-1.5 border px-2 py-1 text-[11px] transition hover:brightness-125"
                          style={{
                            borderColor: theme.borderHex,
                            backgroundColor: theme.bgPanel,
                            color: theme.textPrimary,
                          }}
                        >
                          <Icon className="h-3 w-3" style={{ color: theme.accentHex }} />
                          {app.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Matching Apps */}
              <div>
                <p className="mb-1.5 text-[10px] font-bold tracking-[0.18em]" style={{ color: theme.textMuted }}>
                  {searchQuery ? `APPLICATIONS (${searchResults.apps.length})` : 'ALL APPLICATIONS (13)'}
                </p>
                {searchResults.apps.length === 0 ? (
                  <p className="text-[11px]" style={{ color: theme.textMuted }}>
                    No matching applications.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                    {searchResults.apps.map((app) => {
                      const Icon = APP_ICONS[app.id];
                      return (
                        <button
                          key={app.id}
                          type="button"
                          onClick={() => openApp(app.id)}
                          className="flex items-start gap-2.5 border border-transparent p-2 text-left transition hover:bg-white/5"
                          style={{ borderColor: 'transparent' }}
                        >
                          <div
                            className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center border"
                            style={{ borderColor: theme.borderHex, backgroundColor: theme.bgPanel }}
                          >
                            <Icon className="h-3.5 w-3.5" style={{ color: theme.accentHex }} />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-[11px] font-semibold" style={{ color: theme.textPrimary }}>
                              {app.title}
                            </p>
                            <p className="truncate text-[10px]" style={{ color: theme.textMuted }}>
                              {app.category} · {app.shortcut}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Matching Virtual Files */}
              {searchQuery && (
                <div>
                  <p className="mb-1.5 text-[10px] font-bold tracking-[0.18em]" style={{ color: theme.textMuted }}>
                    VIRTUAL FILES ({searchResults.files.length})
                  </p>
                  {searchResults.files.length === 0 ? (
                    <p className="text-[11px]" style={{ color: theme.textMuted }}>
                      No matching files in mounted directories.
                    </p>
                  ) : (
                    <div className="space-y-1">
                      {searchResults.files.map(({ file, locked }) => (
                        <button
                          key={file.id}
                          type="button"
                          onClick={() => openApp('files', { fileId: file.id })}
                          className="flex w-full items-center justify-between gap-2 border px-2.5 py-1.5 text-left transition hover:brightness-125"
                          style={{ borderColor: theme.borderHex, backgroundColor: theme.bgPanel }}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-[11px] font-semibold" style={{ color: theme.accentHex }}>
                              {file.name}
                            </p>
                            <p className="truncate text-[10px]" style={{ color: theme.textMuted }}>
                              {file.dir} · {file.metadataNote}
                            </p>
                          </div>
                          <span className="shrink-0 text-[10px]" style={{ color: locked ? theme.textMuted : theme.secondaryHex }}>
                            {locked ? 'LOCKED' : 'OPEN'}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div
              className="flex flex-wrap items-center justify-between gap-2 border-t px-3 py-2 text-[10px]"
              style={{ backgroundColor: theme.bgPanel, borderColor: theme.borderHex }}
            >
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCaseFile();
                  }}
                  className="inline-flex items-center gap-1 border px-2 py-1 hover:brightness-125"
                  style={{ borderColor: theme.borderHex }}
                >
                  <Briefcase className="h-3 w-3" style={{ color: theme.accentHex }} />
                  CASE FILE
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenArcade();
                  }}
                  className="inline-flex items-center gap-1 border px-2 py-1 hover:brightness-125"
                  style={{ borderColor: theme.borderHex }}
                >
                  <Gamepad2 className="h-3 w-3" style={{ color: theme.secondaryHex }} />
                  ARCADE
                </button>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1 border px-2.5 py-1 font-bold tracking-wider hover:brightness-125"
                style={{
                  borderColor: theme.accentHex,
                  backgroundColor: theme.accentSoft,
                  color: theme.accentHex,
                }}
              >
                <Power className="h-3 w-3" />
                LOGOUT
              </button>
            </div>
          </div>
        )}

        {/* ========================= NOTIFICATION CENTRE POPOVER ========================= */}
        {notifOpen && (
          <div
            className="absolute bottom-2 right-2 z-[84] w-[min(360px,calc(100%-16px))] border shadow-2xl"
            style={{
              backgroundColor: theme.bgWindow,
              borderColor: theme.accentHex,
            }}
          >
            <div
              className="flex items-center justify-between border-b px-3 py-2"
              style={{ backgroundColor: theme.bgPanel, borderColor: theme.borderHex }}
            >
              <span className="text-[11px] font-bold tracking-[0.18em]" style={{ color: theme.accentHex }}>
                NOTIFICATIONS ({notifications.length})
              </span>
              {os.dismissedNotifications.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdateOs((prev) => ({ ...prev, dismissedNotifications: [] }))
                  }
                  className="text-[10px] underline opacity-80 hover:opacity-100"
                  style={{ color: theme.secondaryHex }}
                >
                  Restore dismissed
                </button>
              )}
            </div>
            <div className="max-h-72 space-y-2 overflow-y-auto p-3">
              {notifications.length === 0 ? (
                <p className="py-4 text-center text-[11px]" style={{ color: theme.textMuted }}>
                  All local relay notices reviewed. Carrier idle at 86.6 MHz.
                </p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className="border p-2.5"
                    style={{ borderColor: theme.borderHex, backgroundColor: theme.bgPanel }}
                  >
                    <div className="mb-1 flex items-start justify-between gap-2">
                      <p className="text-[11px] font-bold" style={{ color: theme.accentHex }}>
                        {n.title}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateOs((prev) => ({
                            ...prev,
                            dismissedNotifications: [...prev.dismissedNotifications, n.id],
                          }))
                        }
                        className="opacity-60 hover:opacity-100"
                        aria-label="Dismiss notification"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                    <p className="mb-2 text-[11px] leading-snug" style={{ color: theme.textMuted }}>
                      {n.body}
                    </p>
                    <button
                      type="button"
                      onClick={() => openApp(n.targetApp)}
                      className="border px-2 py-0.5 text-[10px] font-semibold tracking-wider hover:brightness-125"
                      style={{
                        borderColor: theme.accentHex,
                        backgroundColor: theme.accentSoft,
                        color: theme.accentHex,
                      }}
                    >
                      OPEN {n.targetApp.toUpperCase()}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* ========================= BOTTOM TASKBAR ========================= */}
      <footer
        className="relative z-[80] flex h-12 shrink-0 items-center justify-between gap-2 border-t px-2 sm:px-3"
        style={{
          backgroundColor: theme.bgPanel,
          borderColor: theme.borderHex,
        }}
      >
        {/* Left: Launcher button + Open Window Tabs */}
        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => {
              playUiClick();
              setNotifOpen(false);
              setContextMenu(null);
              setLauncherOpen((p) => {
                const next = !p;
                if (next) window.setTimeout(() => searchInputRef.current?.focus(), 20);
                return next;
              });
            }}
            className="inline-flex h-8 shrink-0 items-center gap-2 border px-2.5 text-[11px] font-bold tracking-[0.16em] transition hover:brightness-110"
            style={{
              borderColor: launcherOpen ? theme.accentHex : theme.borderHex,
              backgroundColor: launcherOpen ? theme.accentSoft : theme.bgWindow,
              color: theme.accentHex,
            }}
            title="Open Application Launcher (Ctrl+K)"
          >
            <span
              className="h-2.5 w-2.5 rotate-45 border"
              style={{ borderColor: theme.accentHex, backgroundColor: launcherOpen ? theme.accentHex : 'transparent' }}
            />
            <span>SIGNAL_OS</span>
          </button>

          <div className="mx-0.5 hidden h-5 w-px shrink-0 sm:block" style={{ backgroundColor: theme.borderHex }} />

          {windows.map((w) => {
            const def = SIGNAL_OS_APPS.find((a) => a.id === w.appId) ?? SIGNAL_OS_APPS[0];
            const Icon = APP_ICONS[w.appId];
            const isActive = !w.minimized && focusedWindowId === w.id;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => {
                  if (isActive && !isCompact) {
                    minimizeWindow(w.id);
                  } else {
                    focusWindow(w.id);
                  }
                }}
                className="inline-flex h-8 max-w-[148px] shrink-0 items-center gap-1.5 border px-2.5 text-[11px] transition hover:brightness-110"
                style={{
                  borderColor: isActive ? theme.accentHex : theme.borderHex,
                  backgroundColor: isActive ? theme.accentSoft : theme.bgWindow,
                  color: w.minimized ? theme.textMuted : theme.textPrimary,
                }}
                title={def.title}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: isActive ? theme.accentHex : theme.textMuted }} />
                <span className="truncate">{def.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Right: System Status Tray */}
        <div className="flex shrink-0 items-center gap-1.5">
          <span
            className="hidden items-center gap-1 border px-2 py-1 text-[10px] tracking-wider xl:inline-flex"
            style={{ borderColor: theme.borderHex, color: theme.textMuted }}
            title="Standalone offline local environment"
          >
            <WifiOff className="h-3 w-3" style={{ color: theme.secondaryHex }} />
            LOCAL
          </span>

          <button
            type="button"
            onClick={handleCycleTheme}
            className="hidden h-8 items-center gap-1 border px-2 text-[10px] font-semibold tracking-wider transition hover:brightness-125 sm:inline-flex"
            style={{ borderColor: theme.borderHex, backgroundColor: theme.bgWindow, color: theme.secondaryHex }}
            title={`Switch Era Theme (Current: ${os.settings.theme === 'auto' ? `Auto -> ${resolvedThemeId.slice(0, 4)}` : resolvedThemeId.slice(0, 4)})`}
          >
            <SlidersHorizontal className="h-3 w-3" />
            <span>{os.settings.theme === 'auto' ? `AUTO·${resolvedThemeId.slice(0, 4)}` : resolvedThemeId.slice(0, 4)}</span>
          </button>

          <button
            type="button"
            onClick={() => openApp('settings')}
            className="hidden h-8 items-center gap-1 border px-2 text-[10px] font-bold tracking-wider transition hover:brightness-125 md:inline-flex"
            style={{ borderColor: theme.borderHex, backgroundColor: theme.bgWindow, color: theme.accentHex }}
            title={`Clearance: ${clearanceMeta.label} — click to enter auth keys or adjust settings`}
          >
            <Lock className="h-3 w-3" />
            <span>{clearanceMeta.code}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playUiClick();
              setLauncherOpen(false);
              setContextMenu(null);
              setNotifOpen((p) => !p);
            }}
            className="relative flex h-8 w-8 items-center justify-center border transition hover:brightness-125"
            style={{
              borderColor: notifOpen ? theme.accentHex : theme.borderHex,
              backgroundColor: notifOpen ? theme.accentSoft : theme.bgWindow,
              color: notifications.length > 0 ? theme.accentHex : theme.textMuted,
            }}
            title="Notification Centre"
            aria-label="Open Notification Centre"
          >
            <Bell className="h-3.5 w-3.5" />
            {notifications.length > 0 && (
              <span
                className="absolute -right-1 -top-1 flex h-4 min-w-[15px] items-center justify-center px-1 text-[10px] font-bold"
                style={{ backgroundColor: theme.accentHex, color: theme.bgDesktop }}
              >
                {notifications.length}
              </span>
            )}
          </button>

          <div
            className="flex h-8 flex-col items-end justify-center border px-2 leading-none"
            style={{
              borderColor: clockFrozen ? '#e38d66' : theme.borderHex,
              backgroundColor: theme.bgWindow,
            }}
            title={clockFrozen ? 'ANOMALY: RTC clock momentarily frozen at 23:33' : `Station clock (${episode.year})`}
          >
            <span
              className="text-[11px] font-bold tabular-nums"
              style={{ color: clockFrozen ? '#f29f78' : theme.textPrimary }}
            >
              {formatClock(now, clockFrozen)}
            </span>
            <span className="text-[10px] tabular-nums" style={{ color: theme.textMuted }}>
              {episode.year}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
