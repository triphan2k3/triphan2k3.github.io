'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type SentenceEntry,
  SENTENCES_KEY,
  addSentence,
  loadSentences,
  parseStoredSentences,
  removeSentence,
  saveSentences,
} from '@/lib/sentences';

export function useSentences() {
  const [entries, setEntries] = useState<SentenceEntry[]>([]);
  const loaded = useRef(false);

  useEffect(() => {
    setEntries(loadSentences());
    loaded.current = true;
  }, []);

  useEffect(() => {
    if (loaded.current) saveSentences(entries);
  }, [entries]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === SENTENCES_KEY) setEntries(parseStoredSentences(event.newValue));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  return {
    entries,
    add: useCallback((entry: Omit<SentenceEntry, 'id' | 'createdAt'>) => setEntries((prev) => addSentence(prev, entry)), []),
    remove: useCallback((id: string) => setEntries((prev) => removeSentence(prev, id)), []),
    clear: useCallback(() => setEntries([]), []),
  };
}
