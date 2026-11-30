'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

type YTPlayer = {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  setPlaybackRate: (rate: number) => void;
  destroy: () => void;
};

declare global {
  interface Window {
    YT?: { Player: new (el: HTMLElement, options: unknown) => YTPlayer; PlayerState: Record<string, number> };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<void> | null = null;

function loadIframeApi(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();

  apiPromise ??= new Promise<void>((resolve) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      resolve();
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    document.head.appendChild(script);
  });

  return apiPromise;
}

export type PlayerHandle = {
  mountRef: (node: HTMLDivElement | null) => void;
  ready: boolean;
  play: () => void;
  pause: () => void;
  seek: (seconds: number) => void;
  time: () => number;
  setRate: (rate: number) => void;
};

export function useYouTubePlayer(videoId: string | null): PlayerHandle {
  const playerRef = useRef<YTPlayer | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);

  const mountRef = useCallback((node: HTMLDivElement | null) => {
    hostRef.current = node;
  }, []);

  useEffect(() => {
    if (!videoId) return;
    let cancelled = false;

    void loadIframeApi().then(() => {
      if (cancelled || !hostRef.current || !window.YT?.Player) return;
      const target = document.createElement('div');
      hostRef.current.replaceChildren(target);

      playerRef.current = new window.YT.Player(target, {
        videoId,
        playerVars: {
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          cc_load_policy: 0,
          iv_load_policy: 3,
        },
        events: {
          onReady: () => {
            if (!cancelled) setReady(true);
          },
        },
      });
    });

    return () => {
      cancelled = true;
      setReady(false);
      playerRef.current?.destroy();
      playerRef.current = null;
    };
  }, [videoId]);

  return {
    mountRef,
    ready,
    play: useCallback(() => playerRef.current?.playVideo(), []),
    pause: useCallback(() => playerRef.current?.pauseVideo(), []),
    seek: useCallback((seconds: number) => playerRef.current?.seekTo(Math.max(0, seconds), true), []),
    time: useCallback(() => playerRef.current?.getCurrentTime() ?? 0, []),
    setRate: useCallback((rate: number) => playerRef.current?.setPlaybackRate(rate), []),
  };
}
