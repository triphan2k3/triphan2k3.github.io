export type VocabSource = {
  videoId: string;
  videoTitle: string;
  start: number;
  end: number;
  sentence: string;
};

export type VocabEntry = {
  id: string;
  term: string;
  note: string;
  source: VocabSource | null;
  createdAt: number;
};

export const VOCAB_KEY = 'earshot.vocab.v1';

function newId(): string {
  const uuid = globalThis.crypto?.randomUUID?.();
  return uuid ?? `v${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** Trims the punctuation that comes along when a word is lifted out of a sentence. */
export function cleanTerm(raw: string): string {
  return raw
    .replace(/[^\p{L}\p{N}'’\- ]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[-'’]+|[-'’]+$/g, '')
    .trim();
}

export function normaliseTerm(raw: string): string {
  return cleanTerm(raw).toLowerCase().replace(/’/g, "'");
}

export function findEntry(entries: VocabEntry[], term: string): VocabEntry | undefined {
  const key = normaliseTerm(term);
  if (!key) return undefined;
  return entries.find((entry) => normaliseTerm(entry.term) === key);
}

/** Newest first, and never the same word twice. */
export function addEntry(
  entries: VocabEntry[],
  rawTerm: string,
  note = '',
  source: VocabSource | null = null,
): VocabEntry[] {
  const term = cleanTerm(rawTerm);
  if (!term) return entries;
  if (findEntry(entries, term)) return entries;
  return [{ id: newId(), term, note: note.trim(), source, createdAt: Date.now() }, ...entries];
}

export function updateEntry(
  entries: VocabEntry[],
  id: string,
  patch: { term?: string; note?: string },
): VocabEntry[] {
  return entries.map((entry) => {
    if (entry.id !== id) return entry;
    const term = patch.term === undefined ? entry.term : cleanTerm(patch.term);
    return { ...entry, term: term || entry.term, note: patch.note === undefined ? entry.note : patch.note.trim() };
  });
}

export function removeEntry(entries: VocabEntry[], id: string): VocabEntry[] {
  return entries.filter((entry) => entry.id !== id);
}

export function searchEntries(entries: VocabEntry[], query: string): VocabEntry[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return entries;
  return entries.filter(
    (entry) =>
      entry.term.toLowerCase().includes(needle) ||
      entry.note.toLowerCase().includes(needle) ||
      (entry.source?.sentence ?? '').toLowerCase().includes(needle),
  );
}

export function youtubeLink(source: VocabSource): string {
  return `https://www.youtube.com/watch?v=${source.videoId}&t=${Math.max(0, Math.floor(source.start))}`;
}

export function toPlainText(entries: VocabEntry[]): string {
  return entries
    .map((entry) => {
      const head = entry.note ? `${entry.term} — ${entry.note}` : entry.term;
      if (!entry.source) return head;
      const stamp = `${clockish(entry.source.start)}-${clockish(entry.source.end)}`;
      return `${head}\n    ${entry.source.videoTitle} [${stamp}] ${youtubeLink(entry.source)}`;
    })
    .join('\n');
}

function clockish(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Tolerates hand-edited or partially corrupt storage rather than throwing. */
export function parseStored(raw: string | null): VocabEntry[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];

  const entries: VocabEntry[] = [];
  for (const item of data) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const term = typeof row.term === 'string' ? cleanTerm(row.term) : '';
    if (!term) continue;
    entries.push({
      id: typeof row.id === 'string' && row.id ? row.id : newId(),
      term,
      note: typeof row.note === 'string' ? row.note : '',
      source:
        row.source && typeof row.source === 'object'
          ? {
              videoId: String((row.source as Record<string, unknown>).videoId ?? ''),
              videoTitle: String((row.source as Record<string, unknown>).videoTitle ?? ''),
              start: Number((row.source as Record<string, unknown>).start ?? 0) || 0,
              end: Number((row.source as Record<string, unknown>).end ?? 0) || 0,
              sentence: String((row.source as Record<string, unknown>).sentence ?? ''),
            }
          : null,
      createdAt: Number(row.createdAt) || Date.now(),
    });
  }
  return entries;
}

export function loadVocab(): VocabEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    return parseStored(window.localStorage.getItem(VOCAB_KEY));
  } catch {
    return [];
  }
}

export function saveVocab(entries: VocabEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VOCAB_KEY, JSON.stringify(entries));
  } catch {
    // storage disabled or full; the list still works for this session
  }
}
