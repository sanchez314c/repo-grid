> **IN PROGRESS. USE AT YOUR OWN RISK.**
> This project is unfinished and changes without notice.

# RepoGrid

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Electron](https://img.shields.io/badge/Electron-39-blue.svg)](https://electronjs.org)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-brightgreen.svg)](https://nodejs.org)
[![Platform](https://img.shields.io/badge/Platform-Linux-lightgrey.svg)](https://kernel.org)

Portfolio Intelligence Dashboard. Point it at a folder full of repos and it scans, scores, and displays every project in a filterable grid with completeness ratings, tech stack detection, git stats, and one-click actions to open in VS Code, terminal, or file manager.

Built on the Neo-Noir Glass Monitor design system with a frameless transparent Electron window.

## What it does

RepoGrid walks a directory and evaluates each subdirectory as a repository. It checks 17+ criteria across four scoring categories (Documentation, Project Hygiene, Code Quality, Polish), assigns a 0-100 completeness score, and bins repos into tiers T1-T4. Results display as cards in a filterable/sortable grid. Click any card to open a detail panel with the full file checklist, git status, and action buttons.

Stack detection covers 30+ technologies from dependencies and file extensions. Domain classification covers 10 domains (AI & LLM, Security, DevTools, etc.). Export scanned data as a `PORTFOLIO-INVENTORY.json` file.

## Quick start

```bash
git clone https://github.com/sanchez314c/repo-grid.git
cd repo-grid
npm install
./run-source-linux.sh
```

## Requirements

- Node.js 18 or later
- npm 9 or later
- Linux (Ubuntu/Debian recommended)
- Git (for git stats extraction)
- VS Code (optional, for "Open in Editor" action)

## Usage

On first launch, open Settings (gear icon) and select your portfolio directory. Hit **Scan**. Results are cached via `electron-store` so subsequent launches load instantly without rescanning.

### Filtering and sorting

Use the left sidebar to filter by:
- **Tier** — T1 (score 80+), T2 (60-79), T3 (40-59), T4 (below 40)
- **Category** — Desktop App, Web App, API/Backend, CLI Tool, Library/SDK, AI/ML Pipeline, etc.
- **Domain** — AI & LLM, Security & OSINT, Media & Creative, DevTools, etc.
- **Stack** — chip filters per detected technology
- **Completeness range** — drag slider to narrow by score

Search box matches across repo name, description, stack, category, and domain.

Sort by completeness score, name, LOC, or commit count, ascending or descending.

### Detail panel

Click any card to slide open the detail panel (420px). It shows:
- Full file presence checklist (README, LICENSE, CHANGELOG, tests, CI, Docker, etc.)
- Git info: branch, remote URL, total commits, last commit message and date, uncommitted changes
- Action buttons: Open in VS Code, Terminal, File Manager, GitHub

### Export

**File menu -> Export to JSON** saves all scanned data as `PORTFOLIO-INVENTORY.json` to a location you choose.

## Scoring system

| Category | Points | Criteria |
|---|---|---|
| Documentation | 25 | README (10), description >20 chars (5), CHANGELOG (5), CONTRIBUTING (3), SECURITY (2) |
| Project Hygiene | 25 | LICENSE (5), .gitignore (5), .git init (5), run script (4), .env.example (3), Docker (3) |
| Code Quality | 25 | tests dir (10), CI workflows (8), LOC >100 (4), file count >3 (3) |
| Polish | 25 | .github dir (5), icons (5), screenshots (5), version field (3), >5 commits (4), remote URL (3) |

Tiers: **T1** = 80-100, **T2** = 60-79, **T3** = 40-59, **T4** = 0-39

## Project layout

```
src/
  main.js        Electron main process, IPC handlers, window lifecycle
  preload.js     Context bridge, exposes electronAPI to renderer
  renderer.js    All UI logic: grid, filters, detail panel, modals
  scanner.js     Repository scanning engine, scoring, stack detection
  index.html     Single-page app shell, all CSS inline
resources/
  icons/
    icon.png     App icon
docs/
  QUICK_START.md Quick setup guide
  INSTALLATION.md Detailed installation and configuration
```

## Development

Run with DevTools open:

```bash
./run-source-linux.sh --dev
```

Main process logs errors to `~/.repo-grid/error.log`. Renderer logs go to the Chromium DevTools console.

See [CONTRIBUTING.md](CONTRIBUTING.md) for how to add stack detections, scoring criteria, and submit pull requests.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Please read [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) first.

## License

MIT. Copyright (c) 2026 Jason Paul Michaels.
