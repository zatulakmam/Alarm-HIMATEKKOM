import React from 'react';
import { Moon, Sun, Volume2, RotateCcw } from 'lucide-react';
import { AppSettings, SilhouetteIntensity, SoundTone } from '../types/clock';
import { playAlertTone, SOUND_TONE_LABELS } from '../utils/sound';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onResetDefaults: () => void;
}

const SILHOUETTE_OPTIONS: { value: SilhouetteIntensity; label: string }[] = [
  { value: 'off', label: 'Mati' },
  { value: 'subtle', label: 'Halus' },
  { value: 'medium', label: 'Sedang' },
  { value: 'bold', label: 'Jelas' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({ settings, onUpdateSettings, onResetDefaults }) => {
  return (
    <div className="max-w-3xl space-y-6 pb-16">
      <div>
        <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">Pengaturan</h1>
      </div>

      {/* Theme & Silhouette */}
      <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/88 dark:bg-[#141D28]/90 backdrop-blur-xs divide-y divide-slate-200 dark:divide-white/[0.07]">
        <div className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-white">Tema Tampilan</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Pilih mode gelap atau mode terang dengan aksen biru HIMATEKKOM
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-white/[0.06]">
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: 'dark' })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                settings.theme === 'dark'
                  ? 'bg-white dark:bg-[#00629B] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Gelap</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: 'light' })}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                settings.theme === 'light'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Terang</span>
            </button>
          </div>
        </div>

        <div className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-white">Siluet Latar HIMATEKKOM</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Atur ketebalan siluet logo HIMATEKKOM di belakang area timer
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-white/[0.06]">
            {SILHOUETTE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onUpdateSettings({ silhouetteIntensity: opt.value })}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  settings.silhouetteIntensity === opt.value
                    ? 'bg-white dark:bg-[#00629B] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Audio & Goals */}
      <div className="rounded-xl border border-slate-200 dark:border-white/[0.08] bg-white/88 dark:bg-[#141D28]/90 backdrop-blur-xs divide-y divide-slate-200 dark:divide-white/[0.07]">
        <div className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-white">Nada Peringatan Default</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Digunakan untuk timer baru saat waktu habis
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={settings.defaultSoundTone}
              onChange={(e) => onUpdateSettings({ defaultSoundTone: e.target.value as SoundTone })}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0D141C] text-sm text-slate-900 dark:text-white"
            >
              {(Object.keys(SOUND_TONE_LABELS) as SoundTone[]).map((tone) => (
                <option key={tone} value={tone}>
                  {SOUND_TONE_LABELS[tone]}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => playAlertTone(settings.defaultSoundTone, settings.soundVolume)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              <span>Uji Suara</span>
            </button>
          </div>
        </div>

        <div className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-white">Volume Peringatan</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {Math.round(settings.soundVolume * 100)}%
            </p>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.soundVolume}
            onChange={(e) => onUpdateSettings({ soundVolume: parseFloat(e.target.value) })}
            className="w-44 accent-[#00629B] dark:accent-[#38BDF8] cursor-pointer"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={onResetDefaults}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-white/10 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Kembalikan Pengaturan Awal</span>
        </button>
      </div>
    </div>
  );
};
