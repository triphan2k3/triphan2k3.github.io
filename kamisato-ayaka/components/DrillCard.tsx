'use client';

import { useEffect, useMemo, useRef } from 'react';
import type { Comparison } from '@/lib/compare';
import { compare } from '@/lib/compare';
import type { Part } from '@/lib/types';
import { span } from '@/lib/time';
import Pips from './Pips';
import Recorder from './Recorder';

type Props = {
  part: Part;
  total: number;
  typed: string;
  revealed: boolean;
  repeats: number;
  played: number;
  looping: boolean;
  onType: (value: string) => void;
  onReveal: () => void;
  onHide: () => void;
  onNext: () => void;
  onPrev: () => void;
  onReplay: () => void;
  onSaveWord: (word: string) => void;
  isSaved: (word: string) => boolean;
  onSaveSentence: () => void;
  sentenceSaved: boolean;
};

function tier(accuracy: number): 'high' | 'mid' | 'low' {
  if (accuracy >= 0.9) return 'high';
  if (accuracy >= 0.6) return 'mid';
  return 'low';
}

export default function DrillCard({
  part,
  total,
  typed,
  revealed,
  repeats,
  played,
  looping,
  onType,
  onReveal,
  onHide,
  onNext,
  onPrev,
  onReplay,
  onSaveWord,
  isSaved,
  onSaveSentence,
  sentenceSaved,
}: Props) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const result: Comparison | null = useMemo(() => (revealed ? compare(part.text, typed) : null), [
    revealed,
    part.text,
    typed,
  ]);

  useEffect(() => {
    inputRef.current?.focus();
  }, [part.index, revealed]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (event.metaKey || event.ctrlKey) {
        onReplay();
        return;
      }
      if (revealed) onNext();
      else onReveal();
      return;
    }

    if ((event.metaKey || event.ctrlKey) && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
      event.preventDefault();
      if (event.key === 'ArrowRight') onNext();
      else onPrev();
      return;
    }

    if (!revealed) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      onHide();
      return;
    }

    // Typing anything again means "let me try that once more" — drop back to input mode
    // and let the keystroke land in the textarea.
    const isEdit = event.key === 'Backspace' || event.key === 'Delete';
    const isCharacter = event.key.length === 1 && !event.metaKey && !event.ctrlKey;
    if (isEdit || isCharacter) onHide();
  };

  return (
    <div className="panel drill">
      <div className="drill-head">
        <div className="drill-index">
          <span className="drill-number">{String(part.index + 1).padStart(2, '0')}</span>
          <span>
            <span className="drill-stamp">{span(part.start, part.end)}</span>
            <br />
            <span className="drill-of">
              of {total} · {part.wordCount} words
            </span>
          </span>
        </div>
        <Pips total={repeats} played={looping ? played : revealed ? repeats : played} live={looping} />
      </div>

      <div className="typing">
        <textarea
          ref={inputRef}
          value={typed}
          onChange={(event) => onType(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type what you hear…"
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="off"
          aria-label={`What you hear in part ${part.index + 1}`}
        />
      </div>

      {revealed && result ? (
        <div className="answer">
          <div className="answer-label">
            <span className="panel-title">Transcript · click a word to save it</span>
            <span className="score" data-tier={tier(result.accuracy)}>
              <strong>{Math.round(result.accuracy * 100)}%</strong>
              <span>
                {result.correct}/{result.total} words
              </span>
            </span>
          </div>

          <p className="answer-text">
            {result.answer.map((mark, i) => {
              const saved = isSaved(mark.text);
              return (
                <span key={i}>
                  <button
                    type="button"
                    className={`word${mark.state === 'miss' ? ' miss' : ''}${saved ? ' saved' : ''}`}
                    title={saved ? 'Already in your word list' : 'Save to your word list'}
                    onClick={() => {
                      onSaveWord(mark.text);
                      // Keep the drill keyboard working after a click.
                      inputRef.current?.focus();
                    }}
                  >
                    {mark.text}
                  </button>
                  {i < result.answer.length - 1 ? ' ' : ''}
                </span>
              );
            })}
          </p>

          {result.typed.some((mark) => mark.state === 'extra') ? (
            <p className="your-line">
              {result.typed.map((mark, i) => (
                <span key={i} className={mark.state === 'extra' ? 'extra' : undefined}>
                  {mark.text}
                  {i < result.typed.length - 1 ? ' ' : ''}
                </span>
              ))}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="drill-foot">
        <div className="actions">
          <button type="button" className={looping ? 'btn btn-live' : 'btn'} onClick={onReplay}>
            {looping ? `Playing ${Math.min(played, repeats)}/${repeats}` : `Play ${repeats}×`}
          </button>
          {revealed ? (
            <>
              <button type="button" className="btn btn-ghost" onClick={onNext}>
                Next part
              </button>
              <button type="button" className="btn btn-ghost" onClick={onHide}>
                Try again
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-ghost" onClick={onReveal}>
              Check
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              onSaveSentence();
              inputRef.current?.focus();
            }}
            disabled={sentenceSaved}
          >
            {sentenceSaved ? 'Sentence saved' : 'Save sentence'}
          </button>
          <Recorder />
        </div>
        <span className="drill-of">
          {revealed ? 'Enter → next part · type to retry' : 'Enter → show the transcript'}
        </span>
      </div>
    </div>
  );
}
