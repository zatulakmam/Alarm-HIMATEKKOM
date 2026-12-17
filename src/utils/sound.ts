import { SoundTone } from '../types/clock';

let audioCtx: AudioContext | null = null;
let alarmLoopInterval: number | null = null;
let activeMasterGain: GainNode | null = null;
let kringAudioEl: HTMLAudioElement | null = null;
let kringBlobUrl: string | null = null;

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
    }
  }
  return audioCtx;
}

/**
 * Generates a clean, distortion-free 16-bit PCM WAV blob of a deep, warm
 * twin-ring alarm ("kriiing... kriiing...") with rich 220Hz-440Hz body.
 */
function getKringAudioElement(): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null;
  if (kringAudioEl) return kringAudioEl;

  try {
    const sampleRate = 22050;
    const durationSec = 2.1;
    const numSamples = Math.floor(sampleRate * durationSec);
    const dataBytes = numSamples * 2;
    const buffer = new ArrayBuffer(44 + dataBytes);
    const view = new DataView(buffer);

    const writeStr = (offset: number, str: string) => {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataBytes, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // Mono
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataBytes, true);

    const twoPi = 2 * Math.PI;
    for (let i = 0; i < numSamples; i++) {
      const t = i / sampleRate;
      let burstLocal = -1;
      const burstDur = 0.68;

      if (t >= 0 && t < burstDur) {
        burstLocal = t;
      } else if (t >= 0.9 && t < 0.9 + burstDur) {
        burstLocal = t - 0.9;
      }

      let sample = 0;
      if (burstLocal >= 0) {
        const edgeFade = Math.min(1, burstLocal / 0.012, (burstDur - burstLocal) / 0.02);
        const hammerMod = 0.22 + 0.78 * Math.abs(Math.sin(Math.PI * 25 * burstLocal));
        const wave =
          0.44 * Math.sin(twoPi * 1396.91 * t) +
          0.36 * Math.sin(twoPi * 2093.0 * t) +
          0.18 * Math.sin(twoPi * 2793.83 * t) +
          0.10 * Math.sin(twoPi * 3520.0 * t);
        sample = wave * hammerMod * edgeFade * 0.85;
      }

      const clamped = Math.max(-1, Math.min(1, sample));
      view.setInt16(44 + i * 2, Math.round(clamped * 32767), true);
    }

    const blob = new Blob([buffer], { type: 'audio/wav' });
    kringBlobUrl = URL.createObjectURL(blob);
    const audio = new Audio(kringBlobUrl);
    audio.preload = 'auto';
    kringAudioEl = audio;
    return audio;
  } catch {
    return null;
  }
}

/**
 * Call synchronously inside user interaction (e.g. clicking Play or Test Sound)
 * so both HTMLAudioElement and Web AudioContext unlock before timers expire.
 */
export function unlockAudio(): void {
  const ctx = getOrCreateAudioContext();
  if (ctx) {
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    try {
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
    } catch {
      // Ignore unlock errors
    }
  }

  const audio = getKringAudioElement();
  if (audio && audio.paused) {
    const prevMuted = audio.muted;
    audio.muted = true;
    audio
      .play()
      .then(() => {
        audio.pause();
        audio.currentTime = 0;
        audio.muted = prevMuted;
      })
      .catch(() => {
        audio.muted = prevMuted;
      });
  }
}

function silenceActiveGain(): void {
  if (activeMasterGain && audioCtx) {
    try {
      const now = audioCtx.currentTime;
      activeMasterGain.gain.cancelScheduledValues(now);
      activeMasterGain.gain.setTargetAtTime(0.0001, now, 0.015);
    } catch {
      // Ignore disconnect errors
    }
    activeMasterGain = null;
  }
}

function scheduleKringBurst(ctx: AudioContext, dest: AudioNode, startTime: number, duration: number): void {
  const freqs = [
    { hz: 1396.91, amp: 0.44 },
    { hz: 2093.0, amp: 0.36 },
    { hz: 2793.83, amp: 0.18 },
    { hz: 3520.0, amp: 0.10 },
  ];
  const strikeRate = 25;
  const strikePeriod = 1 / strikeRate;
  const strikeCount = Math.floor(duration * strikeRate);

  const burstGain = ctx.createGain();
  burstGain.gain.setValueAtTime(0.001, startTime);
  burstGain.connect(dest);

  for (let i = 0; i < strikeCount; i++) {
    const t = startTime + i * strikePeriod;
    burstGain.gain.setValueAtTime(0.22, t);
    burstGain.gain.linearRampToValueAtTime(1.0, t + 0.008);
    burstGain.gain.exponentialRampToValueAtTime(0.22, t + strikePeriod * 0.92);
  }
  burstGain.gain.exponentialRampToValueAtTime(0.001, startTime + duration + 0.04);

  freqs.forEach(({ hz, amp }) => {
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(hz, startTime);
    oscGain.gain.setValueAtTime(amp, startTime);
    osc.connect(oscGain);
    oscGain.connect(burstGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.06);
  });
}

function scheduleTone(ctx: AudioContext, tone: SoundTone, volume: number): void {
  silenceActiveGain();

  const now = ctx.currentTime + 0.02;
  const masterGain = ctx.createGain();
  const safeVol = Math.max(0.05, Math.min(1, volume)) * 0.85;
  masterGain.gain.setValueAtTime(safeVol, now);
  masterGain.connect(ctx.destination);
  activeMasterGain = masterGain;

  if (tone === 'kring') {
    scheduleKringBurst(ctx, masterGain, now, 0.68);
    scheduleKringBurst(ctx, masterGain, now + 0.9, 0.68);
  } else if (tone === 'chime') {
    const freqs = [261.63, 329.63, 392.0, 523.25];
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.13);
      noteGain.gain.setValueAtTime(0.001, now + idx * 0.13);
      noteGain.gain.exponentialRampToValueAtTime(0.95, now + idx * 0.13 + 0.025);
      noteGain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.13 + 0.75);
      osc.connect(noteGain);
      noteGain.connect(masterGain);
      osc.start(now + idx * 0.13);
      osc.stop(now + idx * 0.13 + 0.8);
    });
  } else if (tone === 'digital') {
    for (let i = 0; i < 4; i++) {
      const start = now + i * 0.22;
      [261.63, 523.25].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const noteGain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        noteGain.gain.setValueAtTime(0.001, start);
        noteGain.gain.exponentialRampToValueAtTime(idx === 0 ? 0.65 : 0.45, start + 0.015);
        noteGain.gain.exponentialRampToValueAtTime(0.001, start + 0.15);
        osc.connect(noteGain);
        noteGain.connect(masterGain);
        osc.start(start);
        osc.stop(start + 0.16);
      });
    }
  } else if (tone === 'bell') {
    const partials = [196.0, 392.0, 587.33];
    partials.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      noteGain.gain.setValueAtTime(0.001, now);
      noteGain.gain.exponentialRampToValueAtTime(0.85 / (idx + 1), now + 0.02);
      noteGain.gain.exponentialRampToValueAtTime(0.001, now + 1.45);
      osc.connect(noteGain);
      noteGain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 1.5);
    });
  } else {
    const pattern = [220.0, 329.63, 220.0, 440.0];
    pattern.forEach((freq, idx) => {
      const start = now + idx * 0.16;
      const osc = ctx.createOscillator();
      const noteGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      noteGain.gain.setValueAtTime(0.001, start);
      noteGain.gain.exponentialRampToValueAtTime(0.9, start + 0.02);
      noteGain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(noteGain);
      noteGain.connect(masterGain);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }
}

export function playAlertTone(tone: SoundTone, volume = 0.85): void {
  if (tone === 'kring') {
    const audio = getKringAudioElement();
    if (audio) {
      audio.loop = false;
      audio.muted = false;
      audio.volume = Math.max(0.05, Math.min(1, volume));
      audio.currentTime = 0;
      audio.play().catch(() => {
        const ctx = getOrCreateAudioContext();
        if (ctx) {
          if (ctx.state === 'suspended') {
            ctx.resume().then(() => scheduleTone(ctx, tone, volume)).catch(() => {});
          } else {
            scheduleTone(ctx, tone, volume);
          }
        }
      });
      return;
    }
  }

  const ctx = getOrCreateAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    ctx
      .resume()
      .then(() => {
        scheduleTone(ctx, tone, volume);
      })
      .catch(() => {});
  } else {
    scheduleTone(ctx, tone, volume);
  }
}

export function stopAlarmLoop(): void {
  if (alarmLoopInterval !== null) {
    window.clearInterval(alarmLoopInterval);
    alarmLoopInterval = null;
  }
  if (kringAudioEl) {
    try {
      kringAudioEl.pause();
      kringAudioEl.loop = false;
      kringAudioEl.currentTime = 0;
    } catch {
      // Ignore pause errors
    }
  }
  silenceActiveGain();
}

/**
 * Repeats the alarm sound indefinitely until stopAlarmLoop() is called by the user.
 */
export function startAlarmLoop(tone: SoundTone, volume = 0.85): void {
  stopAlarmLoop();

  if (tone === 'kring') {
    const audio = getKringAudioElement();
    if (audio) {
      audio.loop = true;
      audio.muted = false;
      audio.volume = Math.max(0.05, Math.min(1, volume));
      audio.currentTime = 0;
      audio.play().catch(() => {
        playAlertTone(tone, volume);
        alarmLoopInterval = window.setInterval(() => {
          const ctx = getOrCreateAudioContext();
          if (ctx) scheduleTone(ctx, tone, volume);
        }, 2100);
      });
      return;
    }
  }

  playAlertTone(tone, volume);
  alarmLoopInterval = window.setInterval(() => {
    playAlertTone(tone, volume);
  }, 1850);
}

export const SOUND_TONE_LABELS: Record<SoundTone, string> = {
  kring: 'Alarm Kriiing (Klasik)',
  chime: 'Chime Harmoni',
  digital: 'Digital Beep',
  bell: 'Lonceng Teknik',
  pulse: 'Himatekkom Pulse',
};
