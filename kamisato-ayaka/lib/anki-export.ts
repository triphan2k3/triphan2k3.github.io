import type { SentenceEntry } from './sentences';
import type { VocabEntry } from './vocab';

// Must match the schema notes in the vault: 06. English/7. Anki/english_vocab.md and english_sentence.md.
export const VOCAB_FILE = 'english_vocab.csv';
export const SENTENCE_FILE = 'english_sentence.csv';
const VOCAB_DECK = 'Obsidian::English::Vocabulary';
const SENTENCE_DECK = 'Obsidian::English::Sentences';
const BASE_COLUMNS = ['anki_nid', 'deck', 'model', 'tags'];
export const VOCAB_COLUMNS = [...BASE_COLUMNS, 'id', 'word', 'ipa', 'meaning', 'sentence', 'img', 'other_examples', 'note'];
export const SENTENCE_COLUMNS = [...BASE_COLUMNS, 'id', 'sentence', 'audio_url', 'ipa_note', 'note'];

type Row = Record<string, string>;

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Wraps the first whole-word match of `word` in a c1 cloze; Anki refuses a cloze note without one. */
export function clozeSentence(sentence: string, word: string): string {
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(word)}(?![\\p{L}\\p{N}])`, 'iu');
  if (sentence && pattern.test(sentence)) return sentence.replace(pattern, (match) => `{{c1::${match}}}`);
  return sentence ? `${sentence} ({{c1::${word}}})` : `{{c1::${word}}}`;
}

export function embedUrl(videoId: string, start: number, end: number): string {
  return `https://www.youtube.com/embed/${videoId}?start=${Math.floor(start)}&end=${Math.ceil(end)}&rel=0`;
}

export function vocabRows(entries: VocabEntry[]): Row[] {
  return entries.map((entry) => ({
    deck: VOCAB_DECK,
    model: 'english_vocab',
    id: entry.source ? `${entry.source.videoId}@${Math.floor(entry.source.start)}#${entry.term}` : `manual#${entry.term}`,
    word: entry.term,
    meaning: entry.note,
    sentence: clozeSentence(entry.source?.sentence ?? '', entry.term),
  }));
}

export function sentenceRows(entries: SentenceEntry[]): Row[] {
  return entries.map((entry) => ({
    deck: SENTENCE_DECK,
    model: 'english_sentence',
    id: entry.id,
    sentence: entry.text,
    audio_url: embedUrl(entry.videoId, entry.start, entry.end),
  }));
}

export function toCsv(columns: string[], rows: Row[]): string {
  const cell = (value: string | undefined) => {
    const text = value ?? '';
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [columns, ...rows.map((row) => columns.map((name) => row[name]))].map((values) => values.map(cell).join(',')).join('\r\n') + '\r\n';
}

export function downloadCsv(fileName: string, csv: string): void {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
