import type { SentenceEntry } from './sentences';
import type { VocabEntry } from './vocab';

/** A CSV that Anki's File → Import reads with note type, deck and columns preset (file headers, Anki 2.1.54+). */
export type AnkiFile = { name: string; notetype: string; deck: string; columns: string[] };

// Anki maps columns to fields by position: they must be the note type's first fields, in order.
export const VOCAB_FILE: AnkiFile = {
  name: 'english_vocab.csv',
  notetype: 'english_vocab',
  deck: 'English::Vocabulary',
  columns: ['id', 'word', 'sentence'],
};
export const SENTENCE_FILE: AnkiFile = {
  name: 'english_sentence.csv',
  notetype: 'english_sentence',
  deck: 'English::Sentences',
  columns: ['id', 'sentence', 'audio_url'],
};

type Row = Record<string, string>;

export function embedUrl(videoId: string, start: number, end: number): string {
  return `https://www.youtube.com/embed/${videoId}?start=${Math.floor(start)}&end=${Math.ceil(end)}&rel=0`;
}

export function vocabRows(entries: VocabEntry[]): Row[] {
  return entries.map((entry) => ({
    id: entry.source ? `${entry.source.videoId}@${Math.floor(entry.source.start)}#${entry.term}` : `manual#${entry.term}`,
    word: entry.term,
    sentence: entry.source?.sentence.trim() ?? '',
  }));
}

export function sentenceRows(entries: SentenceEntry[]): Row[] {
  return entries.map((entry) => ({
    id: entry.id,
    sentence: entry.text,
    audio_url: embedUrl(entry.videoId, entry.start, entry.end),
  }));
}

export function toCsv(file: AnkiFile, rows: Row[]): string {
  const cell = (value: string | undefined) => {
    const text = value ?? '';
    return /[",\r\n]|^#/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const headers = ['#separator:Comma', '#html:false', `#notetype:${file.notetype}`, `#deck:${file.deck}`, `#columns:${file.columns.join(',')}`];
  const lines = rows.map((row) => file.columns.map((name) => cell(row[name])).join(','));
  return [...headers, ...lines].join('\r\n') + '\r\n';
}

export function downloadCsv(file: AnkiFile, rows: Row[]): void {
  const csv = toCsv(file, rows);
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  URL.revokeObjectURL(url);
}
