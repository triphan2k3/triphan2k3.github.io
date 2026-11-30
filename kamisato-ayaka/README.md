# Kamisato Ayaka

English dictation practice from a YouTube video. The video is split into short parts, each part
loops T times (5 by default), you type what you hear, and Enter shows the transcript with the
words you missed marked.

Live at https://triphan2k3.github.io/kamisato-ayaka/, next to the Digital Garden.

## Use it

1. Paste a YouTube link and click **Load video**.
2. Copy the `curl` command the page shows, run it in a terminal (needs `jq`), and open the
   `.vtt` file it saves. Pasting YouTube's own "Show transcript" text also works.

3. Click words in a revealed transcript to save them, and **Save sentence** to keep a part.
   **Export CSV** on the word list and the sentence list downloads `english_vocab.csv` and
   `english_sentence.csv`, the Anki tables in the vault (`06. English/7. Anki`). Merge them with
   the Obsidian command **Anki CSV Sync: Append CSV rows to table**.

The page is static, so it can't look up caption tracks itself: YouTube only hands those out to
its apps, not to web pages. The command does that lookup from your machine.

## Develop

```bash
npm install
npm run dev        # http://localhost:3000/kamisato-ayaka/
npm test           # parsers, segmenter, word diff, word list
npm run typecheck
npm run build      # static export to out/
```

## Deploy

`.github/workflows/deploy.yml` builds the garden, then this app, and copies `out/` to
`dist/kamisato-ayaka/` before uploading to GitHub Pages.
