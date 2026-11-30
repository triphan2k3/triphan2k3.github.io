'use client';

import { useEffect, useRef, useState } from 'react';
import { useRecorder } from './use-recorder';

export default function Recorder() {
  const recorder = useRecorder();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);

  // A fresh take invalidates whatever the audio element was holding.
  useEffect(() => {
    setPlaying(false);
    audioRef.current?.load();
  }, [recorder.clipUrl]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      audio.currentTime = 0;
      setPlaying(false);
      return;
    }
    void audio.play();
  };

  return (
    <div className="rec-inline">
      {recorder.state === 'idle' ? (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => void recorder.start()}
          disabled={!recorder.supported}
          title="Record yourself shadowing this part"
        >
          <span className="rec-dot rec-dot-still" /> Record
        </button>
      ) : null}

      {recorder.state === 'recording' ? (
        <button type="button" className="btn btn-live btn-sm" onClick={recorder.hold}>
          <span className="rec-dot" /> Pause {recorder.seconds.toFixed(1)}s
        </button>
      ) : null}

      {recorder.state === 'held' ? (
        <>
          <button type="button" className="btn btn-sm" onClick={togglePlay}>
            {playing ? '■ Stop' : '▶ Play mine'}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => void recorder.discard()}
            title="Delete this take and record again"
          >
            ✕ Redo
          </button>
        </>
      ) : null}

      {recorder.clipUrl ? (
        <audio
          ref={audioRef}
          src={recorder.clipUrl}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          hidden
        />
      ) : null}

      {recorder.error ? <span className="rec-error">{recorder.error}</span> : null}
    </div>
  );
}
