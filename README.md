# Hanzi Studio

A personal, offline-first web app for learning Mandarin from zero to HSK 3.0 level 2: 155 lessons, 1,265 words, handwriting, tones, sentences and spaced repetition. `SPEC.md` and `ROADMAP.md` are the source of truth.

## Install (once)

You need Node 24 or newer and Microsoft Edge.

```
cd app
npm ci
npm run build
npm run preview
```

1. Open `http://localhost:5317` in Edge. Always use this exact address: your progress belongs to it.
2. Install it: Edge menu → **Apps** → **Install Hanzi Studio**.
3. Follow the first-run checklist. Choose a backup folder and pick **Allow on every visit**.
4. In **Settings → Audio**, download the packs so the recordings work offline.

You can now close the terminal.

## Every day

Open **Hanzi Studio** from the Start menu. It works offline, and nothing else needs to be running. A backup goes to your folder on the first start of each study day and after every lesson or review session.

## Update

```
git pull
cd app
npm ci
npm run build
npm run preview
```

Open the app while `npm run preview` is running, then close and reopen it once. Your progress is kept.

## Restore a backup

**Settings → Data → Import…** and choose a `hanzi-studio-YYYY-MM-DD.json.gz` file. Importing merges: nothing you already have is lost or counted twice.

## Develop

```
cd app
npm run dev        # http://localhost:5317
npm run typecheck && npm run lint && npm test
npm run e2e        # Playwright, Chromium
```

Content pipeline (Python 3.12, [uv](https://docs.astral.sh/uv/)):

```
cd content
uv run pipeline all
uv run pytest -q
```

Licences and attributions: `LICENSES.md`, also in the app under **Settings → Licences**.
