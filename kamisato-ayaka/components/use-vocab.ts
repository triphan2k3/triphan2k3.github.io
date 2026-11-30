'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type VocabEntry,
  type VocabSource,
  VOCAB_KEY,
  addEntry,
  loadVocab,
  parseStored,
  removeEntry,
  saveVocab,
  updateEntry,
} from '@/lib/vocab';

export type VocabApi = {
  entries: VocabEntry[];
  ready: boolean;
  add: (term: string, note?: string, source?: VocabSource | null) => boolean;
  update: (id: string, patch: { term?: string; note?: string }) => void;
  remove: (id: string) => void
  clear: () => void;
};

export function useVocab(): VocabApi {
  const [entries, setEntries] = useState<VocabEntry[]>([]);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  // Read after mount so the server and client render the same first paint.
  useEffect(() => {
    setEntries(loadVocab());
    loaded.current = true;
    setReady(true);
  }, []);

  useEffect(() => {
    if (loaded.current) saveVocab(entries);
  }, [entries]);

  // Keep a second tab of the app in step.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === VOCAB_KEY) setEntries(parseStored(event.newValue));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const add = useCallback((term: string, note = '', source: VocabSource | null = null) => {
    let added = false;
    setEntries((prev) => {
      const next = addEntry(prev, term, note, source);
      added = next !== prev;
      return next;
    });
    return added;
  }, []);

  return {
    entries,
    ready,
    add,
    update: useCallback((id, patch) => setEntries((prev) => updateEntry(prev, id, patch)), []),
    remove: useCallback((id) => setEntries((prev) => removeEntry(prev, id)), []),
    clear: useCallback(() => setEntries([]), []),
  };
}
