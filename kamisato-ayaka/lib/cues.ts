import type { Cue } from './types';

const BLANK = /^\s*$/;

function tidy(text: string): string {
  return text
    .replace(/\r/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function seal(cues: Cue[], fallbackGap = 2): Cue[] {
  const kept = cues.filter((c) => c.text && !BLANK.test(c.text)).sort((a, b) => a.start - b.start);
  return kept.map((cue, i) => {
    const next = kept[i + 1];
    const ceiling = next ? next.start : cue.start + fallbackGap;
    const end = cue.end > cue.start ? Math.min(cue.end, Math.max(ceiling, cue.start + 0.2)) : ceiling;
    return { ...cue, end: Math.max(end, cue.start + 0.2) };
  });
}

type Json3Seg = { utf8?: string; tOffsetMs?: number };
type Json3Event = { tStartMs?: number; dDurationMs?: number; segs?: Json3Seg[]; aAppend?: number };

/**
 * Auto-generated tracks carry per-word offsets plus "roll-up" repeat events; word-level
 * cues survive both and let the segmenter cut on punctuation instead of caption lines.
 */
export function parseJson3(payload: string): Cue[] {
  const data = JSON.parse(payload) as { events?: Json3Event[] };
  const events = data.events ?? [];
  const cues: Cue[] = [];

  for (const event of events) {
    if (event.aAppend === 1) continue;
    if (!event.segs || event.tStartMs === undefined) continue;
    const base = event.tStartMs;
    const duration = event.dDurationMs ?? 0;

    for (const seg of event.segs) {
      const text = tidy(seg.utf8 ?? '');
      if (!text) continue;
      const start = (base + (seg.tOffsetMs ?? 0)) / 1000;
      cues.push({ start, end: (base + duration) / 1000, text });
    }
  }

  return seal(cues);
}

export function parseTimedTextXml(payload: string): Cue[] {
  const cues: Cue[] = [];
  const re = /<(?:text|p)\b([^>]*)>([\s\S]*?)<\/(?:text|p)>/g;
  let match: RegExpExecArray | null;

  while ((match = re.exec(payload))) {
    const attrs = match[1];
    const start = Number(/\b(?:start|t)="([\d.]+)"/.exec(attrs)?.[1] ?? NaN);
    if (!Number.isFinite(start)) continue;
    const dur = Number(/\b(?:dur|d)="([\d.]+)"/.exec(attrs)?.[1] ?? NaN);
    const scale = /\bt="/.test(attrs) ? 1000 : 1;
    const from = start / scale;
    const text = tidy(match[2]);
    if (!text) continue;
    cues.push({ start: from, end: from + (Number.isFinite(dur) ? dur / scale : 2), text });
  }

  return seal(cues);
}

function stamp(value: string): number {
  const parts = value.trim().replace(',', '.').split(':').map(Number);
  if (parts.some((n) => !Number.isFinite(n))) return NaN;
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}

const CUE_LINE = /(\d{1,2}:\d{2}(?::\d{2})?[.,]\d{1,3}|\d{1,2}:\d{2}:\d{2})\s*-->\s*(\d{1,2}:\d{2}(?::\d{2})?[.,]\d{1,3}|\d{1,2}:\d{2}:\d{2})/;

/** Handles SRT and WebVTT, which differ only in a header and the decimal separator. */
export function parseSubtitleText(payload: string): Cue[] {
  const lines = payload.replace(/\r/g, '').split('\n');
  const cues: Cue[] = [];
  let current: Cue | null = null;

  for (const line of lines) {
    const timing = CUE_LINE.exec(line);
    if (timing) {
      const start = stamp(timing[1]);
      const end = stamp(timing[2]);
      current = { start, end, text: '' };
      if (Number.isFinite(start)) cues.push(current);
      continue;
    }
    if (!current) continue;
    if (BLANK.test(line)) {
      current = null;
      continue;
    }
    if (/^(WEBVTT|NOTE|STYLE|REGION|Kind:|Language:)/i.test(line)) continue;
    if (/^\d+$/.test(line.trim()) && !current.text) continue;
    const text = tidy(line);
    if (text) current.text = current.text ? `${current.text} ${text}` : text;
  }

  return seal(cues);
}

const PANEL_STAMP = /^(\d{1,2}:\d{2}(?::\d{2})?)(?:\s+(.*))?$/;

/**
 * The text you get by copying YouTube's own "Show transcript" panel: a timestamp line
 * followed by its line of speech, with no end times. End times come from the next cue.
 */
export function parseTranscriptPanel(payload: string): Cue[] {
  const lines = payload.replace(/\r/g, '').split('\n');
  const cues: Cue[] = [];
  let current: Cue | null = null;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;

    const match = PANEL_STAMP.exec(line);
    if (match) {
      const start = stamp(match[1]);
      if (!Number.isFinite(start)) continue;
      current = { start, end: start, text: tidy(match[2] ?? '') };
      cues.push(current);
      continue;
    }

    if (!current) continue;
    const text = tidy(line);
    if (text) current.text = current.text ? `${current.text} ${text}` : text;
  }

  return seal(cues);
}

/** True when the text looks like a copied transcript panel rather than a subtitle file. */
function looksLikePanel(payload: string): boolean {
  const lines = payload.split('\n').map((l) => l.trim()).filter(Boolean);
  const stamped = lines.filter((l) => PANEL_STAMP.test(l)).length;
  return stamped >= 2 && stamped >= lines.length / 4;
}

export function parseAnySubtitle(payload: string): Cue[] {
  const trimmed = payload.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('{')) return parseJson3(trimmed);
  if (trimmed.startsWith('<')) return parseTimedTextXml(trimmed);
  if (CUE_LINE.test(trimmed)) return parseSubtitleText(trimmed);
  if (looksLikePanel(trimmed)) return parseTranscriptPanel(trimmed);
  throw new Error(
    "That does not look like a transcript. Copy YouTube's transcript panel, or open a subtitle file.",
  );
}
