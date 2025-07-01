# RepoGrid — CLAUDE.md

## Project Overview
**RepoGrid** is a Portfolio Intelligence Dashboard built with Electron. It scans, scores, and visualizes an entire local repository portfolio. Repos are graded on a 0-100 completeness scale across documentation, hygiene, code quality, and polish — then displayed in a filterable/sortable grid or list view.

## Tech Stack
- **Runtime**: Electron (v39+), Node.js 24
- **Renderer**: Vanilla JS + HTML/CSS (Neo-Noir Glass Monitor design system)
- **Storage**: electron-store (persistent config + scan cache)
- **Platform target**: Linux (primary), macOS, Windows

## Key Files
| File | Purpose |
|------|---------|
| `src/main.js` | Electron main process — window creation, IPC handlers, app lifecycle |
| `src/preload.js` | Context bridge — exposes safe IPC API to renderer |
| `src/renderer.js` | Frontend logic — grid/list rendering, filters, search, sort |
| `src/scanner.js` | Repo scanning engine — scoring, stack detection, git info extraction |
| `src/index.html` | UI shell and CSS (Neo-Noir Glass design) |
| `run-source-linux.sh` | Linux launcher with zombie cleanup, sandbox fix, dep check |

## Commands
```bash
# Run (production mode)
./run-source-linux.sh

# Run (dev mode with DevTools)
./run-source-linux.sh --dev

# Or via npm
npm start       # production
npm run dev     # development
```

## Architecture Notes
- IPC channels: `scan-repos`, `get-cached-results`, `get-config`, `update-config`, `select-scan-dir`, `export-inventory`, `open-in-editor`, `open-in-terminal`, `open-in-file-manager`, `open-external`, `open-repo-github`, `window-minimize`, `window-maximize`, `window-close`
- Score system: 4 categories × 25pts each = 100 max. T1=80+, T2=60-79, T3=40-59, T4<40
- Default scan dir: `/home/user/RAID/Development/Projects/portfolio`

## Author
J. Michaels (sanchez314c) — https://github.com/sanchez314c
