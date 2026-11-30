'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { VocabEntry } from '@/lib/vocab';
import { searchEntries, toPlainText, youtubeLink } from '@/lib/vocab';
import { span } from '@/lib/time';
import { VOCAB_COLUMNS, VOCAB_FILE, downloadCsv, toCsv, vocabRows } from '@/lib/anki-export';

type Props = {
  entries: VocabEntry[];
  onAdd: (term: string, note: string) => boolean;
  onUpdate: (id: string, patch: { term?: string; note?: string }) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
  onJump: (videoId: string, start: number) => void;
};

export default function VocabList({ entries, onAdd, onUpdate, onRemove, onClear, onJump }: Props) {
  const [term, setTerm] = useState('');
  const [note, setNote] = useState('');
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTerm, setDraftTerm] = useState('');
  const [draftNote, setDraftNote] = useState('');
  const [copied, setCopied] = useState(false);
  const noteRef = useRef<HTMLInputElement>(null);

  // The word is usually already right, so open an edit ready to type the meaning.
  useEffect(() => {
    if (!editingId) return;
    noteRef.current?.focus();
    noteRef.current?.select();
  }, [editingId]);

  const shown = useMemo(() => searchEntries(entries, query), [entries, query]);

  const submit = () => {
    if (!term.trim()) return;
    onAdd(term, note);
    setTerm('');
    setNote('');
  };

  const startEdit = (entry: VocabEntry) => {
    setEditingId(entry.id);
    setDraftTerm(entry.term);
    setDraftNote(entry.note);
  };

  const saveEdit = () => {
    if (editingId) onUpdate(editingId, { term: draftTerm, note: draftNote });
    setEditingId(null);
  };

  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(toPlainText(entries));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="panel">
      <div className="panel-head">
        <h2 className="panel-title">Word list</h2>
        <span className="vocab-actions">
          <span className="reel-count">{entries.length === 0 ? 'empty' : `${entries.length} saved`}</span>
          {entries.length > 0 ? (
            <button
              type="button"
              className="btn-link"
              onClick={() => downloadCsv(VOCAB_FILE, toCsv(VOCAB_COLUMNS, vocabRows(entries)))}
            >
              Export CSV
            </button>
          ) : null}
        </span>
      </div>

      <div className="vocab-add">
        <input
          className="vocab-input"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              submit();
            }
          }}
          placeholder="word or phrase"
          aria-label="Word or phrase"
          spellCheck={false}
        />
        <input
          className="vocab-input"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              submit();
            }
          }}
          placeholder="what it means (optional)"
          aria-label="Note"
        />
        <button type="button" className="btn btn-sm" onClick={submit} disabled={!term.trim()}>
          Save
        </button>
      </div>

      {entries.length > 3 ? (
        <div className="vocab-tools">
          <input
            className="vocab-input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="filter…"
            aria-label="Filter the list"
          />
          <button type="button" className="btn-link" onClick={() => void copyAll()}>
            {copied ? 'Copied' : 'Copy all'}
          </button>
          <button
            type="button"
            className="btn-link vocab-danger"
            onClick={() => {
              if (window.confirm(`Delete all ${entries.length} saved words?`)) onClear();
            }}
          >
            Clear
          </button>
        </div>
      ) : null}

      {entries.length === 0 ? (
        <p className="hint vocab-empty">
          Click any word in a revealed transcript to save it here, or type one above. The list stays in this browser.
        </p>
      ) : (
        <ul className="vocab-rows">
          {shown.map((entry) =>
            editingId === entry.id ? (
              <li key={entry.id} className="vocab-row vocab-row-editing">
                <input
                  className="vocab-input"
                  value={draftTerm}
                  onChange={(event) => setDraftTerm(event.target.value)}
                  aria-label="Edit word"
                />
                <input
                  ref={noteRef}
                  className="vocab-input"
                  value={draftNote}
                  onChange={(event) => setDraftNote(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') saveEdit();
                    if (event.key === 'Escape') setEditingId(null);
                  }}
                  placeholder="what it means"
                  aria-label="Edit note"
                />
                <span className="vocab-actions">
                  <button type="button" className="btn btn-sm" onClick={saveEdit}>
                    Save
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditingId(null)}>
                    Cancel
                  </button>
                </span>
              </li>
            ) : (
              <li key={entry.id} className="vocab-row">
                <div className="vocab-main">
                  <span className="vocab-term">{entry.term}</span>
                  {entry.note ? <span className="vocab-note">{entry.note}</span> : null}
                </div>

                {entry.source ? (
                  <div className="vocab-origin">
                    <button
                      type="button"
                      className="vocab-stamp"
                      onClick={() => onJump(entry.source!.videoId, entry.source!.start)}
                      title="Jump to this moment"
                    >
                      {span(entry.source.start, entry.source.end)}
                    </button>
                    <a
                      className="vocab-video"
                      href={youtubeLink(entry.source)}
                      target="_blank"
                      rel="noreferrer"
                      title={entry.source.videoTitle}
                    >
                      {entry.source.videoTitle}
                    </a>
                  </div>
                ) : (
                  <div className="vocab-origin">
                    <span className="vocab-stamp vocab-stamp-none">added by hand</span>
                  </div>
                )}

                <span className="vocab-actions">
                  <button type="button" className="btn-link" onClick={() => startEdit(entry)}>
                    Edit
                  </button>
                  <button type="button" className="btn-link vocab-danger" onClick={() => onRemove(entry.id)}>
                    Remove
                  </button>
                </span>
              </li>
            ),
          )}
          {shown.length === 0 ? <li className="vocab-row hint">Nothing matches that filter.</li> : null}
        </ul>
      )}
    </div>
  );
}
