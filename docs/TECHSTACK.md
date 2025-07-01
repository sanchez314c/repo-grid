# Tech Stack — RepoGrid

## Runtime
| Layer | Technology | Version |
|-------|-----------|---------|
| Desktop framework | Electron | ^39.0.0 |
| JS runtime | Node.js | 24 (via .nvmrc) |
| Package manager | npm | latest |

## Frontend
| Layer | Technology | Notes |
|-------|-----------|-------|
| UI framework | Vanilla JS | No React/Vue — intentional, minimal deps |
| Styling | Pure CSS | Embedded in index.html |
| Design system | Neo-Noir Glass Monitor | Custom dark glass aesthetic |
| IPC bridge | Electron contextBridge | preload.js exposes safe API |

## Storage
| Layer | Technology | Notes |
|-------|-----------|-------|
| Persistent config | electron-store ^11.0.2 | Stores scanDir, last scan time |
| Scan cache | electron-store | Caches results for instant reload |

## Core Modules
| Module | Role |
|--------|------|
| `src/main.js` | Electron main process, IPC handlers |
| `src/preload.js` | Context bridge / security boundary |
| `src/renderer.js` | Grid/list UI, filters, search, sort |
| `src/scanner.js` | Repo scanning, scoring engine, git extraction |
| `src/index.html` | HTML shell + embedded CSS |

## Scoring Engine (scanner.js)
- 17+ file presence checks (README, LICENSE, CHANGELOG, .gitignore, tests, CI/CD, Docker, etc.)
- 30+ stack/framework detection rules
- 8 category types (Desktop App, Web App, API/Backend, CLI Tool, Library/SDK, AI/ML Pipeline, etc.)
- 9 domain classifications (AI & LLM, Security & OSINT, Media & Creative, DevTools, etc.)
- Git metadata extraction: branch, remote, last commit, uncommitted changes, total commits
- LOC counting with exclusion patterns

## Platform Support
| Platform | Status | Runner |
|----------|--------|--------|
| Linux | Primary | run-source-linux.sh |
| macOS | Supported | run-source-mac.sh |
| Windows | Supported | run-source-windows.bat |
