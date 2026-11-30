'use client';

import type { Part, PartResult } from '@/lib/types';
import { span } from '@/lib/time';

type Props = {
  parts: Part[];
  activeIndex: number;
  results: Record<number, PartResult>;
  onSelect: (index: number) => void;
};

export default function PartLedger({ parts, activeIndex, results, onSelect }: Props) {
  return (
    <div className="panel">
      <div className="panel-head">
        <h2 className="panel-title">Parts</h2>
        <span className="reel-count">{parts.length} total</span>
      </div>
      <div className="ledger">
        {parts.map((part) => {
          const result = results[part.index];
          return (
            <button
              key={part.index}
              type="button"
              className="ledger-row"
              aria-current={part.index === activeIndex}
              onClick={() => onSelect(part.index)}
            >
              <span className="ledger-num">{String(part.index + 1).padStart(2, '0')}</span>
              <span className="ledger-time">{span(part.start, part.end)}</span>
              <span className="ledger-text" data-masked={!result}>
                {result ? part.text : `${part.wordCount} words`}
              </span>
              <span className="ledger-score">{result ? `${Math.round(result.accuracy * 100)}%` : '—'}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
