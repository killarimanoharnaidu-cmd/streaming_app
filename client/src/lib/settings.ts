import type { Settings } from './types';

export const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 3, 4];
export const QUALITIES = ['auto', '360p', '480p', '720p', '1080p', '4K'];
export const ASPECT_MODES = ['contain', 'cover', 'fill', 'zoom'] as const;
export type AspectMode = (typeof ASPECT_MODES)[number];

export const ACCENTS: { id: string; name: string; from: string; to: string }[] = [
  { id: 'aurora', name: 'Aurora', from: '#5b8cff', to: '#a855f7' },
  { id: 'sunset', name: 'Sunset', from: '#ff7a45', to: '#ff2d7a' },
  { id: 'mint', name: 'Mint', from: '#22d3a6', to: '#38bdf8' },
  { id: 'violet', name: 'Violet', from: '#8b5cf6', to: '#ec4899' },
  { id: 'amber', name: 'Amber', from: '#fbbf24', to: '#f97316' },
];

export const EQ_PRESETS: Record<string, number[]> = {
  flat: [0, 0, 0, 0, 0],
  cinema: [4, 2, -1, 2, 4],
  music: [3, 1, 0, 2, 3],
  bass: [8, 5, 0, -1, 0],
  voice: [-3, 0, 4, 5, 1],
  late: [2, 0, -2, -1, 3],
};

export const DEFAULT_SETTINGS: Settings = {
  // Appearance
  theme: 'dark',
  accent: 'aurora',
  reduceMotion: false,
  // General / playback
  autoplayNext: true,
  resumePlayback: true,
  defaultSpeed: 1,
  seekStep: 10,
  doubleTapSeek: 10,
  gestureBrightness: true,
  gestureVolume: true,
  gestureSeek: true,
  swipeSensitivity: 1,
  aspect: 'contain',
  loopVideo: false,
  backgroundPlayback: true,
  // Subtitles
  subtitleLang: 'en',
  subtitleSize: 100,
  subtitleColor: '#ffffff',
  subtitleBackground: 0.45,
  subtitleBold: false,
  subtitleOffset: 0,
  // Audio
  eqPreset: 'flat',
  eqBands: '0,0,0,0,0',
  bassBoost: 0,
  audioBoost: 1,
  audioDelay: 0,
  // Streaming
  preferredQuality: 'auto',
  dataSaver: false,
  adaptiveStreaming: true,
  autoplayStreams: true,
  // Downloads
  downloadQuality: '720p',
  downloadWifiOnly: false,
  downloadLocation: 'browser',
  // Privacy & security
  kidsMode: false,
  hidePrivate: true,
  lockOnBackground: false,
  // Misc
  language: 'en',
  notificationsEnabled: true,
  notifyNewContent: true,
  notifyDownloads: true,
  scanOnStart: true,
  // Sleep timer
  sleepTimerMinutes: 0,
};

export function mergeSettings(stored: Settings | undefined): Settings {
  return { ...DEFAULT_SETTINGS, ...(stored || {}) };
}

export const SETTING_GROUPS = ['appearance', 'general', 'player', 'video', 'audio', 'subtitle', 'streaming', 'network', 'privacy', 'downloads', 'storage', 'language', 'notifications', 'about'] as const;
