'use client';

import { SENTENCE_COLUMNS, SENTENCE_FILE, downloadCsv, sentenceRows, toCsv } from '@/lib/anki-export';
import type { SentenceEntry } from '@/lib/sentences';
import { span } from '@/lib/time';

type Props = {
  entries: SentenceEntry[];
  onRemove: (id: string) => void;
  onClear: () => void;
  onJump: (videoId: string, start: number) => void;
};

export default function SentenceList({ entries, onRemove, onClear, onJump }: Props) {
  return (
    <div className="panel">
      <div className="panel-head">
        <h2 className="panel-title">Sentence list</h2>
        <span className="vocab-actions">
          <span className="reel-count">{entries.length === 0 ? 'empty' : `${entries.length} saved`}</span>
          {entries.length > 0 ? (
            <>
              <button
                type="button"
                className="btn-link"
                onClick={() => downloadCsv(SENTENCE_FILE, toCsv(SENTENCE_COLUMNS, sentenceRows(entries)))}
              >
                Export CSV
              </button>
              <button
                type="button"
                className="btn-link vocab-danger"
                onClick={() => {
                  if (window.confirm(`Delete all ${entries.length} saved sentences?`)) onClear();
                }}
              >
                Clear
              </button>
            </>
          ) : null}
        </span>
      </div>

      {entries.length === 0 ? (
        <p className="hint vocab-empty">
          Press <b>Save sentence</b> on a part to keep it for the Sentences deck. The list stays in this browser.
        </p>
      ) : (
        <ul className="vocab-rows">
          {entries.map((entry) => (
            <li key={entry.id} className="vocab-row">
              <div className="vocab-main">
                <span className="vocab-note">{entry.text}</span>
              </div>
              <div className="vocab-origin">
                <button
                  type="button"
                  className="vocab-stamp"
                  onClick={() => onJump(entry.videoId, entry.start)}
                  title="Jump to this moment"
                >
                  {span(entry.start, entry.end)}
                </button>
                <span className="vocab-video" title={entry.videoTitle}>
                  {entry.videoTitle}
                </span>
              </div>
              <span className="vocab-actions">
                <button type="button" className="btn-link vocab-danger" onClick={() => onRemove(entry.id)}>
                  Remove
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
