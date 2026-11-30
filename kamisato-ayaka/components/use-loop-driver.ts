'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Part } from '@/lib/types';
import type { PlayerHandle } from './use-youtube-player';

type Drive = {
  part: Part;
  remaining: number;
  phase: 'playing' | 'gap';
};

export type LoopState = {
  /** Plays already delivered for the current part. */
  played: number;
  looping: boolean;
  progress: number;
  start: (part: Part, repeats: number) => void;
  stop: () => void;
};

const TICK_MS = 60;

export function useLoopDriver(player: PlayerHandle, gapMs: number): LoopState {
  const driveRef = useRef<Drive | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [played, setPlayed] = useState(0);
  const [looping, setLooping] = useState(false);
  const [progress, setProgress] = useState(0);

  const stop = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    driveRef.current = null;
    setLooping(false);
    setProgress(0);
    player.pause();
  }, [player]);

  const start = useCallback(
    (part: Part, repeats: number) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = null;
      driveRef.current = { part, remaining: Math.max(1, repeats), phase: 'playing' };
      setPlayed(1);
      setProgress(0);
      setLooping(true);
      player.seek(part.start);
      player.play();
    },
    [player],
  );

  useEffect(() => {
    const id = setInterval(() => {
      const drive = driveRef.current;
      if (!drive) return;

      const { part } = drive;
      const now = player.time();
      const length = Math.max(0.2, part.end - part.start);
      setProgress(Math.min(1, Math.max(0, (now - part.start) / length)));

      if (drive.phase !== 'playing') return;
      // A manual scrub outside the window means the user took over.
      if (now < part.start - 1.5 || now > part.end + 1.5) {
        driveRef.current = null;
        setLooping(false);
        return;
      }
      if (now < part.end - 0.05) return;

      if (drive.remaining > 1) {
        drive.remaining -= 1;
        drive.phase = 'gap';
        player.pause();
        timerRef.current = setTimeout(() => {
          if (driveRef.current !== drive) return;
          drive.phase = 'playing';
          setPlayed((n) => n + 1);
          setProgress(0);
          player.seek(part.start);
          player.play();
        }, gapMs);
        return;
      }

      player.pause();
      driveRef.current = null;
      setLooping(false);
      setProgress(1);
    }, TICK_MS);

    return () => clearInterval(id);
  }, [player, gapMs]);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  return { played, looping, progress, start, stop };
}
