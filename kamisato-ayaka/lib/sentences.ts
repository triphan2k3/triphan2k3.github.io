export type SentenceEntry = {
  id: string;
  videoId: string;
  videoTitle: string;
  start: number;
  end: number;
  text: string;
  createdAt: number;
};

export const SENTENCES_KEY = 'kamisato-ayaka.sentences.v1';

export function sentenceId(videoId: string, start: number): string {
  return `${videoId}@${Math.floor(start)}`;
}

/** Newest first; saving the same part again keeps the first copy. */
export function addSentence(entries: SentenceEntry[], entry: Omit<SentenceEntry, 'id' | 'createdAt'>): SentenceEntry[] {
  const text = entry.text.trim();
  if (!text) return entries;
  const id = sentenceId(entry.videoId, entry.start);
  if (entries.some((existing) => existing.id === id)) return entries;
  return [{ ...entry, text, id, createdAt: Date.now() }, ...entries];
}

export function removeSentence(entries: SentenceEntry[], id: string): SentenceEntry[] {
  return entries.filter((entry) => entry.id !== id);
}

export function parseStoredSentences(raw: string | null): SentenceEntry[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  return data.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as Record<string, unknown>;
    const text = typeof row.text === 'string' ? row.text.trim() : '';
    const videoId = typeof row.videoId === 'string' ? row.videoId : '';
    if (!text || !videoId) return [];
    const start = Number(row.start) || 0;
    return [
      {
        id: sentenceId(videoId, start),
        videoId,
        videoTitle: typeof row.videoTitle === 'string' ? row.videoTitle : '',
        start,
        end: Number(row.end) || start,
        text,
        createdAt: Number(row.createdAt) || Date.now(),
      },
    ];
  });
}

export function loadSentences(): SentenceEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    return parseStoredSentences(window.localStorage.getItem(SENTENCES_KEY));
  } catch {
    return [];
  }
}

export function saveSentences(entries: SentenceEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SENTENCES_KEY, JSON.stringify(entries));
  } catch {
    // storage disabled or full; the list still works for this session
  }
}
