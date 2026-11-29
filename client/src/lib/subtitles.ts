export interface Cue {
  start: number;
  end: number;
  text: string;
}

function toSeconds(input: string): number {
  const clean = input.trim().replace(',', '.');
  const parts = clean.split(':').map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

/** Parses WebVTT and SubRip text into a cue list. */
export function parseSubtitles(raw: string): Cue[] {
  const normalized = raw.replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '');
  const blocks = normalized.split(/\n{2,}/);
  const cues: Cue[] = [];
  for (const block of blocks) {
    const lines = block.split('\n').filter((l) => l.trim().length > 0);
    const timeIndex = lines.findIndex((l) => l.includes('-->'));
    if (timeIndex === -1) continue;
    const [fromRaw, toRaw] = lines[timeIndex].split('-->');
    const start = toSeconds(fromRaw);
    const end = toSeconds((toRaw || '').split(' ')[0]);
    const text = lines
      .slice(timeIndex + 1)
      .join('\n')
      .replace(/<[^>]+>/g, '')
      .trim();
    if (text && end > start) cues.push({ start, end, text });
  }
  return cues.sort((a, b) => a.start - b.start);
}

export function activeCue(cues: Cue[], time: number): Cue | null {
  for (const cue of cues) {
    if (time >= cue.start && time <= cue.end) return cue;
  }
  return null;
}

export function looksLikeSubtitleFile(name: string): boolean {
  return /\.(srt|vtt|ass|ssa|sub)$/i.test(name);
}
