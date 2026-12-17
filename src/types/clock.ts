export type NavSection = 'timer' | 'settings';

export type SoundTone = 'kring' | 'chime' | 'digital' | 'bell' | 'pulse';

export interface TimerItem {
  id: string;
  label: string;
  durationMs: number;
  remainingMs: number;
  isRunning: boolean;
  endTimestamp: number | null;
  soundTone: SoundTone;
}

export type SilhouetteIntensity = 'off' | 'subtle' | 'medium' | 'bold';

export interface AppSettings {
  theme: 'dark' | 'light';
  silhouetteIntensity: SilhouetteIntensity;
  defaultSoundTone: SoundTone;
  soundVolume: number; // 0 to 1
}
