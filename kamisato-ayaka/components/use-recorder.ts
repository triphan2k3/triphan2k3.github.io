'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export type RecorderState = 'idle' | 'recording' | 'held';

const MIME_CANDIDATES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
];

function pickMimeType() {
  return MIME_CANDIDATES.find((type) => MediaRecorder.isTypeSupported(type));
}

export function useRecorder() {
  const [state, setState] = useState<RecorderState>('idle');
  const [clipUrl, setClipUrl] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const clipUrlRef = useRef<string | null>(null);

  useEffect(() => {
    setSupported(
      typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia),
    );
  }, []);

  // The mic indicator stays lit for as long as the tracks are live, so release them
  // the moment a take is held rather than holding the device open between takes.
  const releaseMic = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  const releaseClip = useCallback(() => {
    if (clipUrlRef.current) URL.revokeObjectURL(clipUrlRef.current);
    clipUrlRef.current = null;
    setClipUrl(null);
  }, []);

  const start = useCallback(async () => {
    setError(null);
    releaseClip();

    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError('This browser cannot reach the microphone.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = pickMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        chunksRef.current = [];
        releaseMic();

        if (blob.size === 0) {
          setState('idle');
          return;
        }
        const url = URL.createObjectURL(blob);
        clipUrlRef.current = url;
        setClipUrl(url);
        setState('held');
      };

      recorderRef.current = recorder;
      recorder.start();
      setSeconds(0);
      setState('recording');
    } catch (cause) {
      releaseMic();
      setState('idle');
      setError(
        cause instanceof Error && cause.name === 'NotAllowedError'
          ? 'Microphone permission was refused.'
          : 'Could not start recording.',
      );
    }
  }, [releaseClip, releaseMic]);

  // Stopping is what makes the take playable — onstop is where the blob is assembled.
  const hold = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  }, []);

  const discard = useCallback(() => {
    releaseClip();
    void start();
  }, [releaseClip, start]);

  useEffect(() => {
    if (state !== 'recording') return;
    const startedAt = Date.now();
    const id = window.setInterval(() => setSeconds((Date.now() - startedAt) / 1000), 100);
    return () => window.clearInterval(id);
  }, [state]);

  useEffect(
    () => () => {
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        recorder.onstop = null;
        recorder.stop();
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
      if (clipUrlRef.current) URL.revokeObjectURL(clipUrlRef.current);
    },
    [],
  );

  return { state, clipUrl, seconds, error, supported, start, hold, discard };
}
