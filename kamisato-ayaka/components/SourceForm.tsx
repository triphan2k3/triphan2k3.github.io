'use client';

import { useRef, useState } from 'react';
import type { VideoInfo } from '@/lib/types';

const DEFAULT_URL = 'https://www.youtube.com/watch?v=5RCsr1Y8UZA';

type Props = {
  info: VideoInfo | null;
  hasCues: boolean;
  loading: boolean;
  error: string | null;
  onLoad: (url: string) => void;
  onCaptions: (text: string) => void;
};

function downloadCommand(videoId: string): string {
  return `V=${videoId}
URL=$(curl -s 'https://www.youtube.com/youtubei/v1/player?prettyPrint=false' \\
  -H 'content-type: application/json' \\
  -H 'user-agent: com.google.android.youtube/20.10.38 (Linux; U; Android 14)' \\
  -d '{"videoId":"'"$V"'","context":{"client":{"clientName":"ANDROID","clientVersion":"20.10.38","hl":"en","gl":"US"}}}' \\
  | jq -r '[.captions.playerCaptionsTracklistRenderer.captionTracks[]? | select(.languageCode|startswith("en"))] | sort_by(.kind == "asr") | .[0].baseUrl // empty')
curl -s "$(echo "$URL" | sed -E 's/&fmt=[^&]*//')&fmt=vtt" -o "$V.vtt"`;
}

export default function SourceForm({ info, hasCues, loading, error, onLoad, onCaptions }: Props) {
  const [url, setUrl] = useState(DEFAULT_URL);
  const [editingUrl, setEditingUrl] = useState(true);
  const [changingCaptions, setChangingCaptions] = useState(false);
  const [pasted, setPasted] = useState('');
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const askingForCaptions = Boolean(info && (!hasCues || changingCaptions));
  const collapsed = Boolean(info && hasCues && !changingCaptions && !editingUrl);

  const useCaptions = (text: string) => {
    setChangingCaptions(false);
    setEditingUrl(false);
    onCaptions(text);
  };

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    useCaptions(await file.text());
    if (fileRef.current) fileRef.current.value = '';
  };

  const copyCommand = async () => {
    if (!info) return;
    await navigator.clipboard.writeText(downloadCommand(info.videoId));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <section className="panel" style={{ marginBottom: 22 }}>
      <form
        className="source"
        onSubmit={(event) => {
          event.preventDefault();
          setChangingCaptions(false);
          onLoad(url);
        }}
      >
        {collapsed ? null : (
          <div className="source-row">
            <label className="field">
              <span className="field-mark">YouTube</span>
              <input
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="Paste a YouTube link here"
                spellCheck={false}
                autoComplete="off"
              />
            </label>
            <button className="btn" type="submit" disabled={loading}>
              {loading ? 'Loading…' : 'Load video'}
            </button>
          </div>
        )}

        {error ? (
          <div className="notice">
            <strong>{error}</strong>
          </div>
        ) : null}

        {info && hasCues && !changingCaptions ? (
          <div className="chosen">
            <span className="chosen-title" title={info.title}>
              {info.title}
            </span>
            <span className="chosen-actions">
              <button type="button" className="btn-link" onClick={() => setChangingCaptions(true)}>
                Subtitles
              </button>
              <button type="button" className="btn-link" onClick={() => setEditingUrl(true)}>
                New video
              </button>
            </span>
          </div>
        ) : null}

        {askingForCaptions && info ? (
          <div className="rescue">
            <div className="setting-label">
              <span>Load the subtitles</span>
              {hasCues ? (
                <button type="button" className="btn-link" onClick={() => setChangingCaptions(false)}>
                  Hide
                </button>
              ) : null}
            </div>

            <ol className="rescue-steps">
              <li>
                Run this in a terminal (needs <b>jq</b>). It saves <b>{info.videoId}.vtt</b>.
              </li>
            </ol>
            <pre className="command">{downloadCommand(info.videoId)}</pre>

            <div className="actions">
              <button type="button" className="btn btn-sm" onClick={() => void copyCommand()}>
                {copied ? 'Copied' : 'Copy command'}
              </button>
              <button type="button" className="btn btn-sm" onClick={() => fileRef.current?.click()}>
                Open subtitle file
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".srt,.vtt,.txt,.json,.json3"
                hidden
                onChange={(event) => void readFile(event.target.files?.[0])}
              />
            </div>

            <p className="hint">Or copy the transcript from YouTube (…more → Show transcript) and paste it here:</p>
            <textarea
              className="paste-area"
              value={pasted}
              onChange={(event) => setPasted(event.target.value)}
              placeholder={'0:13\nThe first line you want to practise.\n0:20\nThe next line.'}
              spellCheck={false}
            />
            <div className="actions">
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={!pasted.trim()}
                onClick={() => useCaptions(pasted)}
              >
                Start practising with this
              </button>
            </div>
          </div>
        ) : null}

        {!info ? (
          <p className="hint">
            Load a video, then give it its subtitles as a <b>.vtt</b> or <b>.srt</b> file. Subtitles written by a person
            break into cleaner sentences than YouTube&apos;s automatic ones.
          </p>
        ) : null}
      </form>
    </section>
  );
}
