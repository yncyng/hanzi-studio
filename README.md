# Hanzi Studio

A personal, offline-first web app for learning Mandarin from zero to HSK 3.0 level 2 (v1). See `SPEC.md` and `ROADMAP.md`.

## Run
```
cd app
npm install
npm run build
npm run preview   # http://localhost:5317 — install it from Edge as an app
```

## Content pipeline
```
cd content
uv sync
uv run pipeline all
```
