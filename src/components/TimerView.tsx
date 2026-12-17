import React, { useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Maximize2,
  Minimize2,
  PictureInPicture2,
  Pencil,
  Plus,
  Trash2,
  Check,
  Bell,
  X,
  Volume2,
} from 'lucide-react';
import { SoundTone, TimerItem } from '../types/clock';
import { formatFinishClock, formatHMS } from '../utils/timeFormat';
import { playAlertTone, SOUND_TONE_LABELS } from '../utils/sound';

interface TimerViewProps {
  timers: TimerItem[];
  expandedTimerId: string | null;
  miniTimerId: string | null;
  ringingTimerIds: string[];
  defaultSoundTone: SoundTone;
  soundVolume: number;
  onToggleTimer: (id: string) => void;
  onResetTimer: (id: string) => void;
  onStopRinging: (id: string) => void;
  onAddMinute: (id: string) => void;
  onSetExpandedTimer: (id: string | null) => void;
  onSetMiniTimer: (id: string | null) => void;
  onCreateTimer: (timer: Omit<TimerItem, 'id' | 'remainingMs' | 'isRunning' | 'endTimestamp'>) => void;
  onUpdateTimer: (id: string, updates: { label: string; durationMs: number; soundTone: SoundTone }) => void;
  onDeleteTimer: (id: string) => void;
}

interface TimerModalState {
  mode: 'create' | 'edit';
  editingId?: string;
  label: string;
  hours: number;
  minutes: number;
  seconds: number;
  soundTone: SoundTone;
}

const QUICK_PRESETS = [
  { label: '1 menit', minutes: 1 },
  { label: '3 menit', minutes: 3 },
  { label: '5 menit', minutes: 5 },
  { label: '10 menit', minutes: 10 },
  { label: '15 menit', minutes: 15 },
  { label: '25 menit', minutes: 25 },
];

export const TimerView: React.FC<TimerViewProps> = ({
  timers,
  expandedTimerId,
  miniTimerId,
  ringingTimerIds,
  defaultSoundTone,
  soundVolume,
  onToggleTimer,
  onResetTimer,
  onStopRinging,
  onAddMinute,
  onSetExpandedTimer,
  onSetMiniTimer,
  onCreateTimer,
  onUpdateTimer,
  onDeleteTimer,
}) => {
  const [isEditMode, setIsEditMode] = useState(false);
  const [modal, setModal] = useState<TimerModalState | null>(null);

  const expandedTimer = expandedTimerId ? timers.find((t) => t.id === expandedTimerId) ?? null : null;

  const openCreateModal = () => {
    setModal({
      mode: 'create',
      label: 'Timer Baru',
      hours: 0,
      minutes: 5,
      seconds: 0,
      soundTone: defaultSoundTone,
    });
  };

  const openEditModal = (timer: TimerItem) => {
    const totalSec = Math.round(timer.durationMs / 1000);
    setModal({
      mode: 'edit',
      editingId: timer.id,
      label: timer.label,
      hours: Math.floor(totalSec / 3600),
      minutes: Math.floor((totalSec % 3600) / 60),
      seconds: totalSec % 60,
      soundTone: timer.soundTone,
    });
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal) return;
    const totalMs = Math.max(
      1000,
      (Math.max(0, modal.hours) * 3600 + Math.max(0, modal.minutes) * 60 + Math.max(0, modal.seconds)) * 1000
    );
    const cleanLabel =
      modal.label.trim() ||
      (modal.hours > 0
        ? `${modal.hours} jam ${modal.minutes} mnt`
        : modal.minutes > 0
          ? `${modal.minutes} menit`
          : `${modal.seconds} detik`);

    if (modal.mode === 'create') {
      onCreateTimer({
        label: cleanLabel,
        durationMs: totalMs,
        soundTone: modal.soundTone,
      });
    } else if (modal.editingId) {
      onUpdateTimer(modal.editingId, {
        label: cleanLabel,
        durationMs: totalMs,
        soundTone: modal.soundTone,
      });
    }
    setModal(null);
  };

  // Expanded fullscreen-stage view for a single timer
  if (expandedTimer) {
    const progress =
      expandedTimer.durationMs > 0 ? Math.max(0, Math.min(1, expandedTimer.remainingMs / expandedTimer.durationMs)) : 0;
    const size = 340;
    const stroke = 12;
    const radius = (size - stroke) / 2;
    const circumference = 2 * Math.PI * radius;
    const dashOffset = circumference * (1 - progress);
    const isModified = expandedTimer.remainingMs < expandedTimer.durationMs;

    return (
      <div className="relative flex flex-col items-center justify-center min-h-[calc(100vh-8rem)] px-4 py-8">
        <div className="w-full max-w-2xl flex items-center justify-between mb-6">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Mode Layar Penuh</p>
            <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">
              {expandedTimer.label}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onSetExpandedTimer(null)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium bg-white dark:bg-[#16202C] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#1D2A38] transition-colors cursor-pointer"
            title="Perkecil tampilan"
          >
            <Minimize2 className="w-4 h-4" />
            <span>Perkecil</span>
          </button>
        </div>

        <div className="relative flex items-center justify-center my-4">
          <svg width={size} height={size} className="-rotate-90 max-w-full h-auto">
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              strokeWidth={stroke}
              className="stroke-slate-200 dark:stroke-white/10"
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="stroke-[#00629B] dark:stroke-[#38BDF8] transition-[stroke-dashoffset] duration-150 ease-linear"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
            <span className="font-display text-5xl sm:text-6xl font-semibold tracking-tight tabular-nums text-slate-900 dark:text-white">
              {formatHMS(expandedTimer.remainingMs)}
            </span>
            {(expandedTimer.isRunning || isModified) && expandedTimer.remainingMs > 0 && (
              <div className="mt-3 flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400 tabular-nums">
                <Bell className="w-3.5 h-3.5" />
                <span>{formatFinishClock(expandedTimer.remainingMs, expandedTimer.endTimestamp)}</span>
              </div>
            )}
            {expandedTimer.remainingMs === 0 && (
              <span className="mt-3 text-sm font-medium text-amber-600 dark:text-amber-400">Waktu habis</span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 mt-8">
          {ringingTimerIds.includes(expandedTimer.id) && (
            <button
              type="button"
              onClick={() => onStopRinging(expandedTimer.id)}
              className="inline-flex items-center gap-2 px-5 h-12 rounded-full bg-amber-500 hover:bg-amber-600 text-slate-950 text-sm font-semibold shadow-sm transition-colors cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>Matikan Suara</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onToggleTimer(expandedTimer.id)}
            className="w-14 h-14 rounded-full flex items-center justify-center bg-[#00629B] hover:bg-[#004F7D] dark:bg-[#38BDF8] dark:hover:bg-[#7DD3FC] text-white dark:text-slate-950 shadow-sm transition-transform active:scale-95 cursor-pointer"
            aria-label={expandedTimer.isRunning ? 'Jeda timer' : 'Mulai timer'}
          >
            {expandedTimer.isRunning ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-6 h-6 fill-current ml-0.5" />}
          </button>

          <button
            type="button"
            onClick={() => onResetTimer(expandedTimer.id)}
            disabled={!isModified && !expandedTimer.isRunning}
            className="w-12 h-12 rounded-full flex items-center justify-center border border-slate-200 dark:border-white/10 bg-white dark:bg-[#16202C] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2B3A] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
            aria-label="Reset timer"
            title="Reset timer"
          >
            <RotateCcw className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => onAddMinute(expandedTimer.id)}
            className="px-4 h-12 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[#16202C] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2B3A] transition-colors cursor-pointer tabular-nums"
          >
            +1 mnt
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative pb-24">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">Timer</h1>
        </div>

        {isEditMode && (
          <button
            type="button"
            onClick={() => setIsEditMode(false)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-[#00629B] text-white dark:bg-[#38BDF8] dark:text-slate-950 transition-colors cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Selesai Edit</span>
          </button>
        )}
      </div>

      {timers.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white/85 dark:bg-[#141D28]/90 backdrop-blur-xs p-12 text-center max-w-lg mx-auto my-12">
          <p className="font-display text-lg font-medium text-slate-900 dark:text-slate-100">Belum ada timer</p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-6">
            Tambahkan timer baru untuk presentasi, praktikum, atau sesi kerja.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium bg-[#00629B] hover:bg-[#004F7D] dark:bg-[#38BDF8] dark:hover:bg-[#7DD3FC] text-white dark:text-slate-950 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Timer</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-2 gap-5 max-w-5xl">
          {timers.map((timer) => {
            const progress = timer.durationMs > 0 ? Math.max(0, Math.min(1, timer.remainingMs / timer.durationMs)) : 0;
            const ringSize = 204;
            const strokeWidth = 10;
            const radius = (ringSize - strokeWidth) / 2;
            const circumference = 2 * Math.PI * radius;
            const dashOffset = circumference * (1 - progress);
            const isModified = timer.remainingMs < timer.durationMs;
            const isFinished = timer.remainingMs === 0;
            const isMiniActive = miniTimerId === timer.id;

            return (
              <div
                key={timer.id}
                className={`group relative rounded-xl border transition-colors duration-150 p-5 flex flex-col justify-between ${
                  timer.isRunning
                    ? 'border-[#00629B]/55 dark:border-[#38BDF8]/45 bg-white/78 dark:bg-[#131D29]/74'
                    : isFinished
                      ? 'border-amber-500/60 bg-amber-50/78 dark:bg-[#1B2028]/78'
                      : 'border-slate-200/90 dark:border-white/[0.10] bg-white/68 dark:bg-[#121A24]/64 hover:border-slate-300 dark:hover:border-white/20'
                }`}
              >
                {/* Card top header */}
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => openEditModal(timer)}
                    className="text-left font-medium text-sm text-slate-800 dark:text-slate-100 hover:text-[#00629B] dark:hover:text-[#38BDF8] truncate transition-colors cursor-pointer"
                    title="Klik untuk ubah timer"
                  >
                    {timer.label}
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    {isEditMode ? (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditModal(timer)}
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                          aria-label={`Ubah ${timer.label}`}
                          title="Ubah timer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTimer(timer.id)}
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors cursor-pointer"
                          aria-label={`Hapus ${timer.label}`}
                          title="Hapus timer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onSetExpandedTimer(timer.id)}
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                          aria-label={`Perbesar ${timer.label}`}
                          title="Perbesar timer"
                        >
                          <Maximize2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onSetMiniTimer(isMiniActive ? null : timer.id)}
                          className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                            isMiniActive
                              ? 'text-[#00629B] dark:text-[#38BDF8] bg-[#00629B]/10 dark:bg-[#38BDF8]/15'
                              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10'
                          }`}
                          aria-label={`Sematkan mini timer ${timer.label}`}
                          title={isMiniActive ? 'Tutup mini timer' : 'Tampilkan mini timer mengambang'}
                        >
                          <PictureInPicture2 className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Circular SVG Ring */}
                <div className="relative flex items-center justify-center my-5">
                  <svg width={ringSize} height={ringSize} className="-rotate-90">
                    <circle
                      cx={ringSize / 2}
                      cy={ringSize / 2}
                      r={radius}
                      fill="none"
                      strokeWidth={strokeWidth}
                      className="stroke-slate-200 dark:stroke-white/[0.09]"
                    />
                    <circle
                      cx={ringSize / 2}
                      cy={ringSize / 2}
                      r={radius}
                      fill="none"
                      strokeWidth={strokeWidth}
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={dashOffset}
                      className={
                        isFinished
                          ? 'stroke-amber-500'
                          : timer.isRunning || isModified
                            ? 'stroke-[#00629B] dark:stroke-[#38BDF8] transition-[stroke-dashoffset] duration-150 ease-linear'
                            : 'stroke-transparent'
                      }
                    />
                  </svg>

                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-display text-[36px] leading-none font-medium tracking-tight tabular-nums text-slate-900 dark:text-[#E8EDF2]">
                      {formatHMS(timer.remainingMs)}
                    </span>
                    {(timer.isRunning || isModified) && !isFinished && (
                      <div className="mt-2 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        <Bell className="w-3 h-3" />
                        <span>{formatFinishClock(timer.remainingMs, timer.endTimestamp)}</span>
                      </div>
                    )}
                    {isFinished && (
                      <span className="mt-2 text-xs font-medium text-amber-600 dark:text-amber-400">Waktu habis</span>
                    )}
                  </div>
                </div>

                {/* Play / Pause & Reset controls */}
                <div className="flex items-center justify-center gap-3">
                  {ringingTimerIds.includes(timer.id) && (
                    <button
                      type="button"
                      onClick={() => onStopRinging(timer.id)}
                      className="inline-flex items-center gap-1.5 px-4 h-11 rounded-full bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                      aria-label={`Matikan suara ${timer.label}`}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Matikan</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggleTimer(timer.id)}
                    className="w-11 h-11 rounded-full flex items-center justify-center bg-[#00629B] hover:bg-[#004F7D] dark:bg-[#38BDF8] dark:hover:bg-[#7DD3FC] text-white dark:text-slate-950 shadow-xs transition-transform active:scale-95 cursor-pointer"
                    aria-label={timer.isRunning ? `Jeda ${timer.label}` : `Mulai ${timer.label}`}
                  >
                    {timer.isRunning ? (
                      <Pause className="w-4 h-4 fill-current" />
                    ) : (
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onResetTimer(timer.id)}
                    disabled={!isModified && !timer.isRunning}
                    className="w-11 h-11 rounded-full flex items-center justify-center border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
                    aria-label={`Reset ${timer.label}`}
                    title="Reset timer"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Floating Bottom-Right Action Toolbar (mirrors Windows Clock [edit | +]) */}
      <div className="fixed bottom-6 right-6 z-20 flex items-center rounded-xl border border-slate-200 dark:border-white/12 bg-white/95 dark:bg-[#1A2430]/95 backdrop-blur-md shadow-lg overflow-hidden">
        <button
          type="button"
          onClick={() => setIsEditMode((prev) => !prev)}
          className={`w-12 h-11 flex items-center justify-center transition-colors cursor-pointer ${
            isEditMode
              ? 'bg-[#00629B] text-white dark:bg-[#38BDF8] dark:text-slate-950'
              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10'
          }`}
          aria-label="Edit daftar timer"
          title="Edit daftar timer"
        >
          {isEditMode ? <Check className="w-4 h-4" /> : <Pencil className="w-4 h-4" />}
        </button>
        <div className="w-px h-6 bg-slate-200 dark:bg-white/10" />
        <button
          type="button"
          onClick={openCreateModal}
          className="w-12 h-11 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
          aria-label="Tambah timer baru"
          title="Tambah timer baru"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      {/* Add / Edit Timer Modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141D28] p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                {modal.mode === 'create' ? 'Tambah Timer Baru' : 'Ubah Timer'}
              </h2>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                aria-label="Tutup modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="space-y-5">
              {/* Presets */}
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">Preset Cepat</p>
                <div className="grid grid-cols-3 gap-2">
                  {QUICK_PRESETS.map((preset) => (
                    <button
                      key={preset.minutes}
                      type="button"
                      onClick={() =>
                        setModal((m) =>
                          m
                            ? {
                                ...m,
                                hours: 0,
                                minutes: preset.minutes,
                                seconds: 0,
                                label: m.mode === 'create' || m.label.endsWith('menit') ? preset.label : m.label,
                              }
                            : null
                        )
                      }
                      className="px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:border-[#00629B] dark:hover:border-[#38BDF8] hover:text-[#00629B] dark:hover:text-[#38BDF8] transition-colors cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Time inputs */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">Jam</label>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={modal.hours}
                    onChange={(e) => setModal({ ...modal, hours: Math.max(0, Math.min(99, Number(e.target.value) || 0)) })}
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0D141C] text-center font-display text-xl tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00629B] dark:focus:ring-[#38BDF8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">Menit</label>
                  <input
                    type="number"
                    min={0}
                    max={59}
                    value={modal.minutes}
                    onChange={(e) =>
                      setModal({ ...modal, minutes: Math.max(0, Math.min(59, Number(e.target.value) || 0)) })
                    }
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0D141C] text-center font-display text-xl tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00629B] dark:focus:ring-[#38BDF8]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">Detik</label>
                  <input
                    type="number"
                    min={0}
                    max={59}
                    value={modal.seconds}
                    onChange={(e) =>
                      setModal({ ...modal, seconds: Math.max(0, Math.min(59, Number(e.target.value) || 0)) })
                    }
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0D141C] text-center font-display text-xl tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00629B] dark:focus:ring-[#38BDF8]"
                  />
                </div>
              </div>

              {/* Label */}
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">Nama Timer</label>
                <input
                  type="text"
                  maxLength={40}
                  value={modal.label}
                  onChange={(e) => setModal({ ...modal, label: e.target.value })}
                  placeholder="Misal: Presentasi Kelompok 1"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0D141C] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00629B] dark:focus:ring-[#38BDF8]"
                />
              </div>

              {/* Sound Tone */}
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">Nada Peringatan</label>
                <div className="flex items-center gap-2">
                  <select
                    value={modal.soundTone}
                    onChange={(e) => setModal({ ...modal, soundTone: e.target.value as SoundTone })}
                    className="flex-1 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0D141C] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#00629B] dark:focus:ring-[#38BDF8]"
                  >
                    {(Object.keys(SOUND_TONE_LABELS) as SoundTone[]).map((tone) => (
                      <option key={tone} value={tone}>
                        {SOUND_TONE_LABELS[tone]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => playAlertTone(modal.soundTone, soundVolume)}
                    className="h-10 px-3 rounded-lg border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    title="Uji suara"
                    aria-label="Uji suara"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                {modal.mode === 'edit' && modal.editingId && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteTimer(modal.editingId!);
                      setModal(null);
                    }}
                    className="mr-auto px-3.5 py-2 rounded-lg text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 transition-colors cursor-pointer"
                  >
                    Hapus
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="px-4 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg text-sm font-medium bg-[#00629B] hover:bg-[#004F7D] dark:bg-[#38BDF8] dark:hover:bg-[#7DD3FC] text-white dark:text-slate-950 transition-colors cursor-pointer"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
