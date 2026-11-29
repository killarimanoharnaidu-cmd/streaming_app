export function fmtTime(seconds: number | undefined | null): string {
  if (!Number.isFinite(Number(seconds)) || Number(seconds) <= 0) return '0:00';
  const total = Math.floor(Number(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function fmtRuntime(seconds: number | undefined | null): string {  const total = Number(seconds) || 0;
  if (total <= 0) return '—';
  if (total < 3600) return `${Math.max(1, Math.round(total / 60))} min`;
  const h = Math.floor(total / 3600);
  const m = Math.round((total % 3600) / 60);
  return `${h}h ${m}m`;
}

export function fmtBytes(bytes: number): string {
  if (!bytes || bytes < 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  let value = bytes;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i += 1;
  }
  return `${value.toFixed(value >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
}

export function pct(value: number, total: number): number {
  if (!total) return 0;
  return Math.max(0, Math.min(100, (value / total) * 100));
}

export function extOf(name: string): string {
  const clean = name.split('?')[0].split('#')[0];
  const idx = clean.lastIndexOf('.');
  return idx === -1 ? '' : clean.slice(idx + 1).toLowerCase();
}

export const VIDEO_NATIVE = ['mp4', 'webm', 'm4v', 'mov', 'ogv', 'ogg'];
export const VIDEO_UNSUPPORTED = ['mkv', 'avi', 'flv', 'mpg', 'mpeg', '3gp', 'ts', 'wmv', 'divx', 'vob'];
export const AUDIO_NATIVE = ['mp3', 'aac', 'wav', 'flac', 'ogg', 'oga', 'm4a', 'opus', 'weba'];
export const AUDIO_UNSUPPORTED = ['wma', 'ape', 'amr', 'ac3', 'dts'];
export const SUBTITLE_EXT = ['srt', 'ass', 'ssa', 'vtt', 'sub', 'txt'];

export function kindForExtension(ext: string): 'video' | 'audio' | 'subtitle' | 'unsupported' {
  if (SUBTITLE_EXT.includes(ext)) return 'subtitle';
  if (VIDEO_NATIVE.includes(ext)) return 'video';
  if (AUDIO_NATIVE.includes(ext)) return 'audio';
  return 'unsupported';
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `id-${Math.random().toString(36).slice(2)}-${Date.now()}`;
}

export function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return '';
  const diff = Date.now() - then;
  const mins = Math.round(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export function qualityLabel(quality: string): string {
  if (!quality) return 'Auto';
  return quality === 'auto' ? 'Auto' : quality;
}

/** Human-readable duration used by cards and detail pages (e.g. "1h 24m"). */
export const fmtDuration = fmtRuntime;
