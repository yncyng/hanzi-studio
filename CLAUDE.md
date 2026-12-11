# Working agreements for Hanzi Studio

`SPEC.md` (locked v1 spec) and `ROADMAP.md` are the source of truth. Anything not written there is not decided: raise it before building it. `RESEARCH.md` records implementation choices; `HANDOFF.md` is the latest session handoff.

## Commands
App (`app/`):
- `npm run dev` / `npm run preview` — always `http://localhost:5317` with `--strictPort` (SPEC §16.1: IndexedDB is per-origin).
- `npm run typecheck`, `npm run lint`, `npm test` (Vitest), `npm run e2e` (Playwright, Chromium), `npm run build`.

Content (`content/`, Python 3.12 via uv):
- `uv run pipeline <stage>` or `uv run pipeline all`; `uv run pytest -q`; `uv run ruff check . && uv run ruff format --check .`.
- On this Windows PC, uv lives at `%LOCALAPPDATA%\Microsoft\WinGet\Packages\astral-sh.uv_*\uv.exe` and Python installs need `UV_PYTHON_INSTALL_DIR=C:\Users\chini\.uv-python`.

## Layering rules (SPEC §5.3)
- `app/src/domain/` is pure, deterministic TypeScript: no React, no Dexie, **never reads the clock** (time is always passed in). ESLint enforces this.
- UI code never writes to Dexie directly. Every change goes through `data/events.append()`, which writes the event and updates projections in one transaction.
- `events` is append-only: never updated, never deleted. Schema changes only add tables or rebuild projections.

## Standing rules (ROADMAP)
- After M0, milestones land as PRs with green CI, never as direct pushes to `main`.
- PRs touching `domain/` include unit tests; UI PRs include a screenshot.
- New content sources go into `content/sources.lock.json` and `LICENSES.md` in the same PR.
- If a milestone shows SPEC.md is wrong, update SPEC.md in the same PR and call it out.

## Design
- Colour tokens live in `app/src/design/tokens.css` (SPEC §17.1). Red never means "wrong". Gold is never text.
