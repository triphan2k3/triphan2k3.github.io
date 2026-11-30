import type { Cue, Part } from './types';

export type Grain = 'caption' | 'short' | 'medium' | 'long';

export const GRAINS: { value: Grain; label: string; hint: string }[] = [
  { value: 'short', label: 'Short', hint: '4–8s' },
  { value: 'medium', label: 'Medium', hint: '7–13s' },
  { value: 'long', label: 'Long', hint: '12–20s' },
  { value: 'caption', label: 'Caption lines', hint: 'as authored' },
];

const SHAPES: Record<Exclude<Grain, 'caption'>, { min: number; max: number }> = {
  short: { min: 4, max: 8 },
  medium: { min: 7, max: 13 },
  long: { min: 12, max: 20 },
};

const SENTENCE_END = /[.!?…]["')\]]?$/;
const SOFT_END = /[,;:—]$/;

function build(cues: Cue[], index: number): Part {
  const text = cues
    .map((c) => c.text)
    .join(' ')
    .replace(/\s+([,.!?;:])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    index,
    start: cues[0].start,
    end: cues[cues.length - 1].end,
    text,
    wordCount: text.split(/\s+/).filter(Boolean).length,
  };
}

export function segment(cues: Cue[], grain: Grain): Part[] {
  if (cues.length === 0) return [];

  if (grain === 'caption') {
    const merged: Cue[][] = [];
    for (const cue of cues) {
      const last = merged[merged.length - 1];
      // Word-level tracks would yield one-word parts, so glue anything under a second.
      if (last && last[last.length - 1].end - last[0].start < 1.4) last.push(cue);
      else merged.push([cue]);
    }
    return merged.map(build);
  }

  const { min, max } = SHAPES[grain];
  const groups: Cue[][] = [];
  let current: Cue[] = [];

  for (let i = 0; i < cues.length; i += 1) {
    current.push(cues[i]);
    const length = current[current.length - 1].end - current[0].start;
    const next = cues[i + 1];
    const gap = next ? next.start - cues[i].end : Infinity;
    const text = cues[i].text;

    const done =
      length >= max ||
      (length >= min && SENTENCE_END.test(text)) ||
      (length >= min && gap > 0.7) ||
      (length >= (min + max) / 2 && SOFT_END.test(text));

    if (done) {
      groups.push(current);
      current = [];
    }
  }

  if (current.length) {
    const tail = current[current.length - 1].end - current[0].start;
    if (tail < min / 2 && groups.length) groups[groups.length - 1].push(...current);
    else groups.push(current);
  }

  return groups.map(build);
}
