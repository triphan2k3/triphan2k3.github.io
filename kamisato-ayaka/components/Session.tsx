'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { compare } from '@/lib/compare';
import { parseAnySubtitle } from '@/lib/cues';
import { segment } from '@/lib/segment';
import { extractVideoId } from '@/lib/video-id';
import type { Cue, PartResult, VideoInfo } from '@/lib/types';
import DrillCard from './DrillCard';
import PartLedger from './PartLedger';
import ReelStrip from './ReelStrip';
import Settings, { type Options } from './Settings';
import SentenceList from './SentenceList';
import VocabList from './VocabList';
import { useSentences } from './use-sentences';
import { useVocab } from './use-vocab';
import { sentenceId } from '@/lib/sentences';
import { findEntry, youtubeLink } from '@/lib/vocab';
import SourceForm from './SourceForm';
import { useLoopDriver } from './use-loop-driver';
import { useYouTubePlayer } from './use-youtube-player';

const DEFAULTS: Options = {
  repeats: 5,
  grain: 'caption',
  rate: 1,
  gapMs: 750,
  autoPlay: true,
};

function KeysBar() {
  return (
    <div className="panel keys-bar">
      <h2 className="panel-title">Keys</h2>
      <div className="keys">
        <span className="key-row">
          <kbd>Enter</kbd> show the transcript, then move to the next part
        </span>
        <span className="key-row">
          <kbd>any key</kbd> while the transcript shows, hide it and keep typing
        </span>
        <span className="key-row">
          <kbd>Shift</kbd> <kbd>Enter</kbd> new line inside your answer
        </span>
        <span className="key-row">
          <kbd>⌘/Ctrl</kbd> <kbd>Enter</kbd> replay the part
        </span>
        <span className="key-row">
          <kbd>⌘/Ctrl</kbd> <kbd>← →</kbd> previous or next part
        </span>
      </div>
    </div>
  );
}

export default function Session() {
  const [info, setInfo] = useState<VideoInfo | null>(null);
  const [cues, setCues] = useState<Cue[]>([]);
  const [status, setStatus] = useState<'idle' | 'video'>('idle');
  const [error, setError] = useState<string | null>(null);

  const [options, setOptions] = useState<Options>(DEFAULTS);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [typed, setTyped] = useState<Record<number, string>>({});
  const [results, setResults] = useState<Record<number, PartResult>>({});

  const vocab = useVocab();
  const sentences = useSentences();
  const player = useYouTubePlayer(info?.videoId ?? null);
  const loop = useLoopDriver(player, options.gapMs);
  const parts = useMemo(() => segment(cues, options.grain), [cues, options.grain]);
  const part = parts[index] ?? null;

  useEffect(() => {
    if (player.ready) player.setRate(options.rate);
  }, [player, player.ready, options.rate]);

  const loadVideo = useCallback(async (url: string) => {
    const videoId = extractVideoId(url);
    if (!videoId) {
      setError('That does not look like a YouTube link. Copy the address from your browser and paste the whole thing.');
      return;
    }

    setError(null);
    setStatus('video');
    setCues([]);
    setTyped({});
    setResults({});
    setIndex(0);
    setRevealed(false);
    setInfo({ videoId, title: videoId, author: '' });

    try {
      const response = await fetch(
        `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}`,
      );
      if (response.ok) {
        const data = (await response.json()) as { title?: string; author_name?: string };
        setInfo({ videoId, title: data.title ?? videoId, author: data.author_name ?? '' });
      }
    } catch {
      // The title is only a label; the drill works without it.
    } finally {
      setStatus('idle');
    }
  }, []);

  const useCaptions = useCallback((text: string) => {
    try {
      const parsed = parseAnySubtitle(text);
      if (parsed.length === 0) throw new Error('No cues found in that file.');
      setError(null);
      setCues(parsed);
      setTyped({});
      setResults({});
      setIndex(0);
      setRevealed(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not read those captions.');
    }
  }, []);

  const startLoop = useCallback(
    (target = index) => {
      const chosen = parts[target];
      if (chosen) loop.start(chosen, options.repeats);
    },
    [index, parts, loop, options.repeats],
  );

  const goTo = useCallback(
    (next: number) => {
      const clamped = Math.max(0, Math.min(parts.length - 1, next));
      setIndex(clamped);
      setRevealed(false);
    },
    [parts.length],
  );

  const reveal = useCallback(() => {
    if (!part) return;
    loop.stop();
    const answer = typed[part.index] ?? '';
    const scored = compare(part.text, answer);
    setResults((prev) => ({
      ...prev,
      [part.index]: {
        typed: answer,
        accuracy: scored.accuracy,
        correct: scored.correct,
        total: scored.total,
        attempts: (prev[part.index]?.attempts ?? 0) + 1,
      },
    }));
    setRevealed(true);
  }, [part, typed, loop]);

  // Auto-start the loop whenever the drill lands on a new part.
  const armedRef = useRef<number | null>(null);
  useEffect(() => {
    if (!options.autoPlay || !player.ready || !part || revealed) return;
    if (armedRef.current === part.index) return;
    armedRef.current = part.index;
    loop.start(part, options.repeats);
  }, [options.autoPlay, options.repeats, player.ready, part, revealed, loop]);

  useEffect(() => {
    armedRef.current = null;
  }, [parts]);

  const saveWord = useCallback(
    (word: string, note = '') =>
      vocab.add(
        word,
        note,
        info && part
          ? {
              videoId: info.videoId,
              videoTitle: info.title,
              start: part.start,
              end: part.end,
              sentence: part.text,
            }
          : null,
      ),
    [vocab, info, part],
  );

  const jumpToOrigin = useCallback(
    (videoId: string, start: number) => {
      if (!info || info.videoId !== videoId) {
        window.open(youtubeLink({ videoId, videoTitle: '', start, end: start, sentence: '' }), '_blank');
        return;
      }
      const target = parts.findIndex((candidate) => start >= candidate.start && start < candidate.end);
      if (target >= 0) goTo(target);
    },
    [info, parts, goTo],
  );

  const vocabPanel = (
    <VocabList
      entries={vocab.entries}
      onAdd={(term, note) => saveWord(term, note)}
      onUpdate={vocab.update}
      onRemove={vocab.remove}
      onClear={vocab.clear}
      onJump={jumpToOrigin}
    />
  );

  const sentencePanel = (
    <SentenceList
      entries={sentences.entries}
      onRemove={sentences.remove}
      onClear={sentences.clear}
      onJump={jumpToOrigin}
    />
  );

  const summary = useMemo(() => {
    const scored = Object.values(results);
    if (scored.length === 0) return null;
    const correct = scored.reduce((sum, r) => sum + r.correct, 0);
    const total = scored.reduce((sum, r) => sum + r.total, 0);
    return { checked: scored.length, accuracy: total === 0 ? 0 : correct / total };
  }, [results]);

  return (
    <>
      <SourceForm
        info={info}
        hasCues={cues.length > 0}
        loading={status === 'video'}
        error={error}
        onLoad={(url) => void loadVideo(url)}
        onCaptions={useCaptions}
      />

      {info || cues.length > 0 ? <KeysBar /> : null}

      {info || cues.length > 0 ? (
        <div className="workspace">
          <div className="rail">
            {info ? (
              <div className="stage">
                <div className="stage-frame" ref={player.mountRef} />
                <div className="stage-meta">
                  <p className="stage-title">{info.title}</p>
                  <span className="stage-author">{info.author}</span>
                </div>
              </div>
            ) : null}

            {parts.length > 0 ? (
              <ReelStrip
                parts={parts}
                activeIndex={index}
                progress={loop.progress}
                results={results}
                onSelect={goTo}
              />
            ) : null}

            <Settings options={options} onChange={(patch) => setOptions((prev) => ({ ...prev, ...patch }))} />
          </div>

          <div className="rail">
            {part ? (
              <DrillCard
                part={part}
                total={parts.length}
                typed={typed[part.index] ?? ''}
                revealed={revealed}
                repeats={options.repeats}
                played={loop.played}
                looping={loop.looping}
                onType={(value) => setTyped((prev) => ({ ...prev, [part.index]: value }))}
                onReveal={reveal}
                onHide={() => setRevealed(false)}
                onNext={() => goTo(index + 1)}
                onPrev={() => goTo(index - 1)}
                onReplay={() => startLoop()}
                onSaveWord={(word) => saveWord(word)}
                isSaved={(word) => Boolean(findEntry(vocab.entries, word))}
                onSaveSentence={() =>
                  info &&
                  sentences.add({ videoId: info.videoId, videoTitle: info.title, start: part.start, end: part.end, text: part.text })
                }
                sentenceSaved={Boolean(
                  info && sentences.entries.some((entry) => entry.id === sentenceId(info.videoId, part.start)),
                )}
              />
            ) : (
              <div className="panel panel-body">
                <p className="hint">
                  Load the subtitles above and the video splits into parts.
                </p>
              </div>
            )}

            {summary ? (
              <div className="panel panel-head" style={{ borderBottom: 0, borderRadius: 'var(--radius)' }}>
                <h2 className="panel-title">Session</h2>
                <span className="score" data-tier={summary.accuracy >= 0.9 ? 'high' : 'mid'}>
                  <strong>{Math.round(summary.accuracy * 100)}%</strong>
                  <span>across {summary.checked} parts</span>
                </span>
              </div>
            ) : null}

            {parts.length > 0 ? (
              <PartLedger parts={parts} activeIndex={index} results={results} onSelect={goTo} />
            ) : null}

            {vocabPanel}

            {sentencePanel}
          </div>
        </div>
      ) : (
        <>
        <section className="panel empty">
          <h2>Hear it five times. Type it once.</h2>
          <p>
            Paste a YouTube link, load its subtitles, and the video breaks into short parts. Each one loops until
            you have it, then the transcript tells you what you actually missed.
          </p>
          <div className="empty-steps">
            <div className="empty-step">
              <span>01 / LOAD</span>
              <p>Any YouTube link, plus its subtitles as a .vtt or .srt file.</p>
            </div>
            <div className="empty-step">
              <span>02 / LOOP</span>
              <p>Every part repeats T times — five by default, up to twenty, at 0.5× if you need it.</p>
            </div>
            <div className="empty-step">
              <span>03 / TYPE</span>
              <p>Write what you hear. Press Enter to compare it word by word with the transcript.</p>
            </div>
          </div>
        </section>
        {vocab.entries.length > 0 ? <div style={{ marginTop: 18 }}>{vocabPanel}</div> : null}
        {sentences.entries.length > 0 ? <div style={{ marginTop: 18 }}>{sentencePanel}</div> : null}
        </>
      )}
    </>
  );
}
