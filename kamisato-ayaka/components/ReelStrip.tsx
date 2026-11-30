'use client';

import { useEffect, useRef } from 'react';
import type { Part, PartResult } from '@/lib/types';
import { clock } from '@/lib/time';

type Props = {
  parts: Part[];
  activeIndex: number;
  progress: number;
  results: Record<number, PartResult>;
  onSelect: (index: number) => void;
};

export default function ReelStrip({ parts, activeIndex, progress, results, onSelect }: Props) {
  const total = parts.at(-1)?.end ?? 0;
  const done = Object.keys(results).length;
  const bandRef = useRef<HTMLDivElement>(null);

  // With hundreds of parts the band scrolls, so keep the active block on screen.
  useEffect(() => {
    const band = bandRef.current;
    const active = band?.querySelector<HTMLElement>('[data-state="active"]');
    if (!band || !active) return;
    const left = active.offsetLeft - band.clientWidth / 2 + active.offsetWidth / 2;
    band.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
  }, [activeIndex]);

  return (
    <div className="panel reel">
      <div className="reel-head">
        <h2 className="panel-title">Reel</h2>
        <span className="reel-count">
          {done}/{parts.length} checked
        </span>
      </div>

      <div className="reel-band" ref={bandRef} role="list" aria-label="Video parts">
        {parts.map((part) => {
          const state = part.index === activeIndex ? 'active' : results[part.index] ? 'done' : 'open';
          return (
            <button
              key={part.index}
              type="button"
              role="listitem"
              className="reel-block"
              data-state={state}
              style={{ flexGrow: Math.max(0.6, part.end - part.start) }}
              onClick={() => onSelect(part.index)}
              title={`Part ${part.index + 1} · ${clock(part.start)}`}
              aria-label={`Part ${part.index + 1}, starts at ${clock(part.start)}`}
            >
              {state === 'active' ? (
                <span className="reel-fill" style={{ width: `${Math.round(progress * 100)}%` }} />
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="reel-scale">
        <span>0:00</span>
        <span>{clock(total)}</span>
      </div>
    </div>
  );
}
