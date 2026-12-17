import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Hourglass,
  Maximize2,
  Menu,
  Pause,
  Play,
  RotateCcw,
  Settings,
  X,
} from 'lucide-react';
import {
  AppSettings,
  NavSection,
  SilhouetteIntensity,
  TimerItem,
} from './types/clock';
import { HimatekkomLogoBadge, HimatekkomSilhouette } from './components/HimatekkomLogo';
import { TimerView } from './components/TimerView';
import { SettingsView } from './components/SettingsView';
import { startAlarmLoop, stopAlarmLoop, unlockAudio } from './utils/sound';
import { formatHMS } from './utils/timeFormat';

const STORAGE_KEYS = {
  timers: 'himatekkom_timers_v2',
  settings: 'himatekkom_settings_v3',
};

const DEFAULT_TIMERS: TimerItem[] = [
  { id: 't-1', label: '1 menit', durationMs: 60_000, remainingMs: 60_000, isRunning: false, endTimestamp: null, soundTone: 'kring' },
  { id: 't-3', label: '3 menit', durationMs: 180_000, remainingMs: 180_000, isRunning: false, endTimestamp: null, soundTone: 'kring' },
  { id: 't-5', label: '5 menit', durationMs: 300_000, remainingMs: 300_000, isRunning: false, endTimestamp: null, soundTone: 'kring' },
  { id: 't-10', label: '10 menit', durationMs: 600_000, remainingMs: 600_000, isRunning: false, endTimestamp: null, soundTone: 'kring' },
];

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  silhouetteIntensity: 'bold',
  defaultSoundTone: 'kring',
  soundVolume: 0.85,
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface AlertNotification {
  id: string;
  title: string;
  body: string;
  timerId?: string;
}

const SILHOUETTE_OPACITY_CLASSES: Record<SilhouetteIntensity, string> = {
  off: 'opacity-0',
  subtle: 'opacity-[0.12] dark:opacity-[0.15]',
  medium: 'opacity-[0.22] dark:opacity-[0.28]',
  bold: 'opacity-[0.34] dark:opacity-[0.42]',
};

export function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('timer');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [settings, setSettings] = useState<AppSettings>(() => loadFromStorage(STORAGE_KEYS.settings, DEFAULT_SETTINGS));
  const [timers, setTimers] = useState<TimerItem[]>(() => {
    const saved = loadFromStorage<TimerItem[]>(STORAGE_KEYS.timers, DEFAULT_TIMERS);
    return saved.map((t) => ({ ...t, isRunning: false, endTimestamp: null }));
  });

  const [expandedTimerId, setExpandedTimerId] = useState<string | null>(null);
  const [miniTimerId, setMiniTimerId] = useState<string | null>(null);
  const [ringingTimerIds, setRingingTimerIds] = useState<string[]>([]);
  const [notifications, setNotifications] = useState<AlertNotification[]>([]);

  const timersRef = useRef<TimerItem[]>(timers);
  const ringingTimerIdsRef = useRef<string[]>(ringingTimerIds);

  // Sync dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
  }, [settings]);

  // Persist timers & keep ref synced
  useEffect(() => {
    timersRef.current = timers;
    localStorage.setItem(STORAGE_KEYS.timers, JSON.stringify(timers));
  }, [timers]);

  useEffect(() => {
    ringingTimerIdsRef.current = ringingTimerIds;
  }, [ringingTimerIds]);

  const pushNotification = useCallback((title: string, body: string, timerId?: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setNotifications((prev) => [{ id, title, body, timerId }, ...prev].slice(0, 3));
  }, []);

  // Global timer tick engine (high accuracy via Date.now() delta)
  const hasRunningTimers = timers.some((t) => t.isRunning);
  useEffect(() => {
    if (!hasRunningTimers) return;

    const interval = window.setInterval(() => {
      const now = Date.now();
      const currentTimers = timersRef.current;
      const newlyFinished: TimerItem[] = [];

      const nextTimers = currentTimers.map((timer) => {
        if (!timer.isRunning || timer.endTimestamp === null) return timer;
        const remaining = timer.endTimestamp - now;
        if (remaining <= 0) {
          newlyFinished.push(timer);
          return { ...timer, remainingMs: 0, isRunning: false, endTimestamp: null };
        }
        return { ...timer, remainingMs: remaining };
      });

      timersRef.current = nextTimers;
      setTimers(nextTimers);

      if (newlyFinished.length > 0) {
        const latest = newlyFinished[newlyFinished.length - 1];
        startAlarmLoop(latest.soundTone, settings.soundVolume);
        const nextRinging = Array.from(
          new Set([...ringingTimerIdsRef.current, ...newlyFinished.map((t) => t.id)])
        );
        ringingTimerIdsRef.current = nextRinging;
        setRingingTimerIds(nextRinging);
        newlyFinished.forEach((finished) => {
          pushNotification('Timer Selesai', `${finished.label} telah berakhir.`, finished.id);
        });
      }
    }, 100);

    return () => window.clearInterval(interval);
  }, [hasRunningTimers, pushNotification, settings.soundVolume]);

  const clearRingingForTimer = useCallback((id: string) => {
    const next = ringingTimerIdsRef.current.filter((item) => item !== id);
    ringingTimerIdsRef.current = next;
    setRingingTimerIds(next);
    if (next.length === 0) {
      stopAlarmLoop();
    }
  }, []);

  // Timer handlers
  const handleToggleTimer = (id: string) => {
    unlockAudio();
    clearRingingForTimer(id);
    const now = Date.now();
    setTimers((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        if (t.isRunning) {
          const remaining = t.endTimestamp ? Math.max(0, t.endTimestamp - now) : t.remainingMs;
          return { ...t, isRunning: false, remainingMs: remaining, endTimestamp: null };
        }
        const startingMs = t.remainingMs <= 0 ? t.durationMs : t.remainingMs;
        return { ...t, isRunning: true, remainingMs: startingMs, endTimestamp: now + startingMs };
      })
    );
  };

  const handleResetTimer = (id: string) => {
    clearRingingForTimer(id);
    setNotifications((prev) => prev.filter((n) => n.timerId !== id));
    setTimers((prev) =>
      prev.map((t) => (t.id === id ? { ...t, isRunning: false, remainingMs: t.durationMs, endTimestamp: null } : t))
    );
  };

  const handleAddMinute = (id: string) => {
    unlockAudio();
    clearRingingForTimer(id);
    const now = Date.now();
    setTimers((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const added = 60_000;
        const nextRemaining = t.remainingMs + added;
        const nextDuration = Math.max(t.durationMs, nextRemaining);
        return {
          ...t,
          durationMs: nextDuration,
          remainingMs: nextRemaining,
          endTimestamp: t.isRunning ? (t.endTimestamp ?? now) + added : null,
        };
      })
    );
  };

  const handleCreateTimer = (input: Omit<TimerItem, 'id' | 'remainingMs' | 'isRunning' | 'endTimestamp'>) => {
    const newTimer: TimerItem = {
      id: `t-${Date.now()}`,
      label: input.label,
      durationMs: input.durationMs,
      remainingMs: input.durationMs,
      isRunning: false,
      endTimestamp: null,
      soundTone: input.soundTone,
    };
    setTimers((prev) => [...prev, newTimer]);
  };

  const handleUpdateTimer = (id: string, updates: { label: string; durationMs: number; soundTone: AppSettings['defaultSoundTone'] }) => {
    setTimers((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              label: updates.label,
              durationMs: updates.durationMs,
              remainingMs: updates.durationMs,
              isRunning: false,
              endTimestamp: null,
              soundTone: updates.soundTone,
            }
          : t
      )
    );
  };

  const handleDeleteTimer = (id: string) => {
    setTimers((prev) => prev.filter((t) => t.id !== id));
    if (expandedTimerId === id) setExpandedTimerId(null);
    if (miniTimerId === id) setMiniTimerId(null);
  };

  const navItems: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'timer', label: 'Timer', icon: Hourglass },
  ];

  const miniTimer = miniTimerId ? timers.find((t) => t.id === miniTimerId) ?? null : null;

  const selectSection = (section: NavSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#F3F6FA] dark:bg-[#0D131A] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Mobile Header */}
      <header className="md:hidden flex items-center justify-between gap-4 px-4 py-3 border-b border-slate-200 dark:border-white/[0.08] bg-white/95 dark:bg-[#111822]/95 sticky top-0 z-30">
        <div className="flex items-center gap-2.5 min-w-0">
          <HimatekkomLogoBadge size="sm" />
          <span className="font-display text-base font-semibold tracking-tight whitespace-nowrap">HIMATEKKOM Timer</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
          aria-label="Buka menu navigasi"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 top-[61px] z-40 bg-slate-950/50 backdrop-blur-xs" onClick={() => setMobileMenuOpen(false)}>
          <nav
            className="w-64 h-full bg-white dark:bg-[#111822] border-r border-slate-200 dark:border-white/[0.08] p-3 flex flex-col justify-between"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectSection(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#00629B]/10 dark:bg-white/[0.08] text-[#00629B] dark:text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => selectSection('settings')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                activeSection === 'settings'
                  ? 'bg-[#00629B]/10 dark:bg-white/[0.08] text-[#00629B] dark:text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.05]'
              }`}
            >
              <Settings className="w-4 h-4 shrink-0" />
              <span>Pengaturan</span>
            </button>
          </nav>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-[248px] md:shrink-0 flex-col justify-between border-r border-slate-200 dark:border-white/[0.06] bg-white/80 dark:bg-[#101720]/95 px-3 py-4 sticky top-0 h-screen z-20">
        <div>
          {/* Sidebar Top Brand */}
          <div className="flex items-center gap-3 px-2.5 pb-5 mb-2 border-b border-slate-200/80 dark:border-white/[0.06]">
            <HimatekkomLogoBadge size="sm" />
            <div className="min-w-0">
              <span className="font-display text-sm font-semibold tracking-tight text-slate-900 dark:text-white block truncate">
                HIMATEKKOM
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate">Timer</span>
            </div>
          </div>

          <nav className="space-y-1" aria-label="Menu Utama">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectSection(item.id)}
                  className={`relative w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#00629B]/10 dark:bg-white/[0.08] text-[#005B8F] dark:text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.04] hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {active && (
                    <span
                      className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-full bg-[#00629B] dark:bg-[#38BDF8]"
                      aria-hidden="true"
                    />
                  )}
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#00629B] dark:text-[#38BDF8]' : ''}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Settings Nav */}
        <div className="pt-3 border-t border-slate-200/80 dark:border-white/[0.06]">
          <button
            type="button"
            onClick={() => selectSection('settings')}
            className={`relative w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
              activeSection === 'settings'
                ? 'bg-[#00629B]/10 dark:bg-white/[0.08] text-[#005B8F] dark:text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.04] hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {activeSection === 'settings' && (
              <span
                className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-full bg-[#00629B] dark:bg-[#38BDF8]"
                aria-hidden="true"
              />
            )}
            <Settings className={`w-4 h-4 shrink-0 ${activeSection === 'settings' ? 'text-[#00629B] dark:text-[#38BDF8]' : ''}`} />
            <span>Pengaturan</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area with HIMATEKKOM Silhouette Backdrop */}
      <main className="relative flex-1 min-w-0 overflow-x-hidden">
        {/* Ambient HIMATEKKOM Background Silhouette Layer */}
        <div
          className="pointer-events-none select-none fixed inset-0 md:left-[248px] flex items-center justify-center overflow-hidden z-0"
          aria-hidden="true"
        >
          <div className="absolute w-[680px] h-[680px] rounded-full bg-[#00629B]/[0.08] dark:bg-[#00629B]/[0.14] blur-3xl" />

          <HimatekkomSilhouette
            className={`w-[84vw] max-w-[700px] h-auto text-[#005B8F] dark:text-[#1D8AD6] drop-shadow-[0_0_28px_rgba(0,98,155,0.28)] transition-opacity duration-300 ${
              SILHOUETTE_OPACITY_CLASSES[settings.silhouetteIntensity]
            }`}
          />
        </div>

        {/* Active View Content */}
        <div className="relative z-10 p-5 sm:p-8 min-h-screen">
          {activeSection === 'timer' && (
            <TimerView
              timers={timers}
              expandedTimerId={expandedTimerId}
              miniTimerId={miniTimerId}
              ringingTimerIds={ringingTimerIds}
              defaultSoundTone={settings.defaultSoundTone}
              soundVolume={settings.soundVolume}
              onToggleTimer={handleToggleTimer}
              onResetTimer={handleResetTimer}
              onStopRinging={clearRingingForTimer}
              onAddMinute={handleAddMinute}
              onSetExpandedTimer={setExpandedTimerId}
              onSetMiniTimer={setMiniTimerId}
              onCreateTimer={handleCreateTimer}
              onUpdateTimer={handleUpdateTimer}
              onDeleteTimer={handleDeleteTimer}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsView
              settings={settings}
              onUpdateSettings={(partial) => setSettings((prev) => ({ ...prev, ...partial }))}
              onResetDefaults={() => {
                setSettings(DEFAULT_SETTINGS);
                setTimers(DEFAULT_TIMERS);
                setExpandedTimerId(null);
                setMiniTimerId(null);
              }}
            />
          )}
        </div>
      </main>

      {/* Floating Mini-Timer Widget (Picture-in-Picture style) */}
      {miniTimer && !(activeSection === 'timer' && expandedTimerId === miniTimer.id) && (
        <div className="fixed bottom-6 left-4 md:left-[268px] z-30 w-64 rounded-xl border border-[#00629B]/40 dark:border-[#38BDF8]/35 bg-white/95 dark:bg-[#141D28]/95 backdrop-blur-md shadow-xl p-3.5">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300 truncate">{miniTimer.label}</span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setActiveSection('timer');
                  setExpandedTimerId(miniTimer.id);
                }}
                className="w-7 h-7 rounded-md flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                title="Perbesar"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setMiniTimerId(null)}
                className="w-7 h-7 rounded-md flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                title="Tutup mini timer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
              {formatHMS(miniTimer.remainingMs)}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleToggleTimer(miniTimer.id)}
                className="w-9 h-9 rounded-full flex items-center justify-center bg-[#00629B] dark:bg-[#38BDF8] text-white dark:text-slate-950 cursor-pointer"
                aria-label={miniTimer.isRunning ? 'Jeda' : 'Mulai'}
              >
                {miniTimer.isRunning ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current ml-0.5" />}
              </button>
              <button
                type="button"
                onClick={() => handleResetTimer(miniTimer.id)}
                className="w-9 h-9 rounded-full flex items-center justify-center border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                aria-label="Reset"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Non-blocking Toast Alerts for Finished Timers */}
      {notifications.length > 0 && (
        <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)]">
          {notifications.map((notif) => (
            <div
              key={notif.id}
              className="rounded-xl border border-[#00629B]/40 dark:border-[#38BDF8]/40 bg-white dark:bg-[#16212E] shadow-xl p-4 flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{notif.title}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{notif.body}</p>
                {notif.timerId && (
                  <div className="mt-2.5 flex items-center gap-3">
                    {ringingTimerIds.includes(notif.timerId) && (
                      <button
                        type="button"
                        onClick={() => clearRingingForTimer(notif.timerId!)}
                        className="text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                      >
                        Matikan Suara
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        handleResetTimer(notif.timerId!);
                        setNotifications((prev) => prev.filter((n) => n.id !== notif.id));
                      }}
                      className="text-xs font-medium text-[#00629B] dark:text-[#38BDF8] hover:underline cursor-pointer"
                    >
                      Reset Timer
                    </button>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (notif.timerId) clearRingingForTimer(notif.timerId);
                  setNotifications((prev) => prev.filter((n) => n.id !== notif.id));
                }}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer shrink-0"
                aria-label="Tutup notifikasi"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default App;
