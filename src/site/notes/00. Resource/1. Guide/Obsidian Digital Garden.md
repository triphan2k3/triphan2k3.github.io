---
{"dg-publish":true,"permalink":"/00-resource/1-guide/obsidian-digital-garden/","tags":["guide","digital-garden","gardenEntry"],"dg-note-properties":{"tags":["guide","digital-garden","gardenEntry"]}}
---


# Obsidian Digital Garden

How notes from this vault become the site at https://triphan2k3.github.io, and where the dictation page fits.

## Architecture

```mermaid
flowchart LR
    subgraph Obsidian["Obsidian vault (source of truth)"]
        Notes["Notes<br>+ attachments"]
    end
    YT["YouTube video"] -- "curl → .vtt" --> Dictation["Kamisato Ayaka<br>dictation page"]
    Notes -- "Digital Garden plugin<br>(GitHub API)" --> Repo["GitHub repo<br>triphan2k3.github.io"]
    Repo -- "GitHub Actions<br>deploy.yml" --> Pages["GitHub Pages<br>triphan2k3.github.io"]
    Pages -. "/kamisato-ayaka/" .-> Dictation
    Obsidian -. "obsidian-git" .-> Backup["GitHub repo<br>triphan2k3/obsidian"]
```

Everything is written once, in Obsidian; the site only receives copies.

### Obsidian

- The vault is the only place content is edited. Web pages are generated from it.
- Backed up with the **obsidian-git** plugin to the repo `triphan2k3/obsidian`.
- Tables in published notes are plain Markdown tables, or a normal `dataview` query. Avoid `dataviewjs` for published tables: it is published as Obsidian-rendered HTML, so images point to `app://` paths and break on the site.

### Dictation (Kamisato Ayaka)

- English dictation page at https://triphan2k3.github.io/kamisato-ayaka/, source in `kamisato-ayaka/` of the site repo. A static Next.js export, built by the same `deploy.yml` after the garden.
- A video is split into parts; each part loops, you type what you hear, and Enter compares it with the transcript.
- The page can't fetch caption tracks (YouTube only gives them to its apps), so it shows a `curl` command that downloads `<videoId>.vtt` on your machine. Open that file in the page, or paste YouTube's own transcript.
- Click a word in a revealed transcript to save it (word list), or **Save sentence** to keep a part (sentence list). **Export CSV** on each list downloads it.
- Both lists live in the browser (localStorage), so they are per browser.
- Local run: `cd kamisato-ayaka && npm install && npm run dev`, then http://localhost:3000/kamisato-ayaka/.

### GitHub Pages

- The **Digital Garden** plugin commits notes marked `dg-publish: true` to the repo `triphan2k3/triphan2k3.github.io`.
- Each push to `master` runs `deploy.yml` (Eleventy build, then the dictation page into `/kamisato-ayaka/`), which deploys to GitHub Pages.
- Publishing is one-way: the site never writes back to the vault.

## How it works

1. The **Digital Garden** plugin compiles marked notes and commits them to the GitHub repo `triphan2k3/triphan2k3.github.io` (branch `master`).
2. Notes land in `src/site/notes/`, images in `src/site/img/user/`.
3. Every push to `master` runs the GitHub Actions workflow `deploy.yml`, which builds the site with Eleventy and deploys it to GitHub Pages. The site is live about a minute later.

> [!important]
> Publish content **from Obsidian only**. Don't edit `src/site/notes/` in the repo by hand; the plugin owns it.

## Publishing a note

1. Add `dg-publish: true` to the note's properties (or run **Digital Garden: Add publish flag**).
2. Run **Digital Garden: Open Publication Center**.
3. Check the lists of new, changed and deleted notes, then click **Publish**.

To take a note down, set `dg-publish: false` (or remove it) and publish again. The note shows up under deleted notes.

## Note properties

| Property | Effect |
| --- | --- |
| `dg-publish: true` | Publish the note |
| `dg-home: true` | Make it the home page (only one note). Currently this note |
| `dg-hide-in-filetree: true` | Keep the page, but hide it from the sidebar |
| `dg-hide: true` | Hide from the sidebar and the graph |
| `dg-hide-in-graph: true` | Hide from the graph only |
| `dg-pinned: true` | Pin to the top of its folder in the sidebar |
| `dg-permalink: my-url` | Custom URL instead of the folder path |
| `dg-path: Folder/Name` | Show the note at a different path in the site |
| `title: ...` | Title shown on the page and in the sidebar |

URLs come from the vault path, lowercased with dashes: `21. Application/Cube/PLL/PLL T.md` becomes `/21-application/cube/pll/pll-t/`. Moving or renaming a note changes its URL.

## What gets converted

- **Links** `[[Note]]` become links to the published note. Links to unpublished notes are shown as dead links.
- **Images** `![[image.png]]` are uploaded with the note. `![[image.png|150]]` sets the width.
- **Dataview**: ` ```dataview ` blocks are turned into static tables at publish time, using the vault's current data. Re-publish to refresh them.
	- ` ```dataview_ ` (with the underscore) is not a query, so it is published as a raw code block. That's why OLL and PLL in [[21. Rubik/Algorithm\|Algorithm]] show the query text.
- **Math** `$...$` and `$$...$$` work.

## Canvas

A canvas has no properties panel, so the flag goes inside the `.canvas` file (edit it as text, e.g. in VS Code):

```json
"metadata": {
	"frontmatter": {
		"dg-publish": true
	}
}
```

Put it next to `"nodes"` and `"edges"`, then publish from the Publication Center. The page is zoomable and its URL ends in `.canvas/`.

## Look and settings

- Site name, theme (currently AnuPpuccin) and light/dark mode are set in the plugin settings under **Appearance**. Saving them commits an "Update settings" change to the repo.
- Extra CSS goes in `src/site/styles/custom-style.scss` in the repo (code change, via a PR).
- The sidebar always shows a folder, even when every note in it is hidden. Hiding the empty folders themselves would need a CSS change in the repo.

## Repo notes

- `static/` holds files copied into the site as-is:
	- `sw.js` clears the old Jekyll blog's offline cache for returning visitors.
	- `2022/05/04/...`, `2025/01/01/...`, `2026/02/14/...` redirect old blog post URLs to the new pages.
- `scripts/publish-local.js` imitates the plugin for local previews (not for publishing).
- Local preview:
	```sh
	npm run publish:local -- ../../obsidian "21. Application/Cube" "05. Write"
	NODE_USE_SYSTEM_CA=1 npm run site:build
	npm run serve:dist   # http://localhost:8080
	```
	`NODE_USE_SYSTEM_CA=1` is needed on the work laptop, because the company network replaces GitHub's TLS certificate.

## Links

- Docs: https://docs.forestry.md
- Template: https://github.com/oleeskild/digitalgarden
