'use client';

import { GRAINS, type Grain } from '@/lib/segment';

export type Options = {
  repeats: number;
  grain: Grain;
  rate: number;
  gapMs: number;
  autoPlay: boolean;
};

const RATES = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2];

type Props = {
  options: Options;
  onChange: (patch: Partial<Options>) => void;
};

export default function Settings({ options, onChange }: Props) {
  return (
    <div className="panel">
      <div className="panel-head">
        <h2 className="panel-title">Drill settings</h2>
      </div>

      <div className="settings">
        <div className="setting">
          <label className="setting-label" htmlFor="repeats">
            <span>Plays per part</span>
          </label>
          <div className="stepper">
            <button
              type="button"
              onClick={() => onChange({ repeats: options.repeats - 1 })}
              disabled={options.repeats <= 1}
              aria-label="Fewer plays"
            >
              −
            </button>
            <output id="repeats">{options.repeats}×</output>
            <button
              type="button"
              onClick={() => onChange({ repeats: options.repeats + 1 })}
              disabled={options.repeats >= 20}
              aria-label="More plays"
            >
              +
            </button>
          </div>
        </div>

        <div className="setting">
          <span className="setting-label">
            <span>Part length</span>
          </span>
          <div className="segmented">
            {GRAINS.map((grain) => (
              <button
                key={grain.value}
                type="button"
                aria-pressed={options.grain === grain.value}
                onClick={() => onChange({ grain: grain.value })}
              >
                {grain.label}
                <small>{grain.hint}</small>
              </button>
            ))}
          </div>
        </div>

        <div className="setting">
          <span className="setting-label">
            <span>Speed</span>
          </span>
          <div className="segmented segmented-wrap">
            {RATES.map((rate) => (
              <button
                key={rate}
                type="button"
                aria-pressed={options.rate === rate}
                onClick={() => onChange({ rate })}
              >
                {rate}×
              </button>
            ))}
          </div>
        </div>

        <div className="setting">
          <label className="setting-label" htmlFor="gap">
            <span>Pause between plays</span>
            <span className="setting-value">{(options.gapMs / 1000).toFixed(1)}s</span>
          </label>
          <input
            id="gap"
            type="range"
            min={0}
            max={3000}
            step={250}
            value={options.gapMs}
            onChange={(event) => onChange({ gapMs: Number(event.target.value) })}
            style={{ accentColor: 'var(--cobalt)' }}
          />
        </div>

        <label className="toggle">
          <input
            type="checkbox"
            checked={options.autoPlay}
            onChange={(event) => onChange({ autoPlay: event.target.checked })}
          />
          Start the loop automatically on each new part
        </label>
      </div>
    </div>
  );
}
