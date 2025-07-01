# Changelog

## [1.0.3] - 2026-03-14 @ Neo-Noir Restyle Compliance Pass

### Changed
- Added `resizable: true` to `BrowserWindow` config in `src/main.js` per Neo-Noir spec requirement

## [1.0.2] - 2026-03-14 @ Neo-Noir Glass Monitor Restyle

### Changed
- **Restyle**: Full Neo-Noir Glass Monitor design system pass on `index.html`
- Added `drag-handle` div above title bar (z-index 50, -webkit-app-region: drag)
- Updated title bar tagline from "Portfolio Intelligence Dashboard" to "Repository Intelligence Scanner"
- Replaced `title-bar-btn` window controls with `window-ctrl-btn` (circular 28px, gap 6px, close btn red on hover)
- About/Settings icon buttons styled FLAT — no circle background, gap 2px, margin-right 10px
- Repo cards: added glass `::before` inner highlight, `translateY(-2px)` hover, `var(--glass-border)` border, `var(--shadow-card)` base shadow
- Detail panel meta items: upgraded to gradient-card with glass-border and ::before highlight
- Scan/About/Settings modals: glass-border, gradient-card bg, ::before inner highlight
- Modal overlays: use `var(--bg-modal)` token, removed backdrop-filter (no blur as primary glass)
- Scrollbars: invisible at rest, thumb appears on parent container hover
- `.app-container`: added `var(--shadow-float)` (2-layer shadow) for floating feel
- Status bar indicator: corrected initial state to `var(--status-offline)` (set dynamically via JS)
- Escape key handler: closes active About or Settings modal
- All hardcoded color values replaced with CSS variables throughout
- Removed inline `backdrop-filter` from scan overlay (not needed for this overlay style)
- Toolbar secondary buttons use `var(--glass-bg)` instead of `var(--bg-card)` for consistency

## [1.0.1] - 2026-03-14 @ Forensic Security & Quality Audit

### Security Fixes
- **H-1/H-2**: Replaced `exec()` with `execFile()` using argument arrays in `open-in-editor` and `open-in-terminal` IPC handlers — eliminates shell command injection via malicious repo paths
- **H-3**: Added `ALLOWED_CONFIG_KEYS` whitelist to `update-config` IPC handler — prevents renderer from writing arbitrary electron-store keys
- **H-4**: Added `isSafeUrl()` validation to `open-external` and `open-repo-github` — restricts to `http:`/`https:` protocols only
- **H-5**: Added `Array.isArray()` guard on `export-inventory` data payload; added `path.resolve()` on save path
- **H-6**: Fixed IPC event listener memory leak in preload.js — added `removeAllListeners()` before re-registering scan event handlers
- **M-2**: Fixed broken `escapeAttr()` — replaced backslash-escape (ineffective in HTML context) with proper HTML entity encoding (`&#x27;`, `&amp;`, etc.)
- **M-3/M-4**: Eliminated all inline `onclick` with interpolated paths and repo names — converted to `data-*` attributes with event delegation

### Bug Fixes
- **M-1**: Added path validation and `await` to `open-in-file-manager` IPC handler
- **M-5**: Replaced deprecated `webContents.on('crashed')` with `render-process-gone` event for Electron 25+ compatibility
- **M-6**: Fixed unquoted `$(pwd)` in `run-source-linux.sh` `kill_zombie_electrons` — now uses properly quoted variable
- **M-7**: Fixed dead `SKIP_EXTENSIONS` entries (`.min.js`, `.min.css`) — added name-based minified file detection in `countLOC`
- **M-8**: Error stub object in `scanAllRepos` catch block now includes all required boolean and git fields — prevents renderer undefined access crashes
- **M-9**: Added `Array.isArray()` guards on all `repo.stack` accesses in renderer.js (5 sites) — prevents crashes on malformed cached data
- **M-10**: Added `else` error branch to `startScan()` — failed scans now surface error message to user
- **L-1**: Added null window guard to `select-scan-dir` IPC handler
- **L-2**: Fixed `.git` suffix strip in GitHub URL — changed `.replace('.git', '')` to `.replace(/\.git$/, '')`

### Added
- `AUDIT_REPORT.md` — full forensic audit report with all 22 findings documented

## [1.0.0] - 2026-03-14 @ Compliance Audit & Auto-Fix

### Fixed
- Injected Linux Chromium flags (`enable-transparent-visuals`, `disable-gpu-compositing`, `no-sandbox`) into `src/main.js` before `app.whenReady()`
- Updated `package.json` scripts: added `--no-sandbox` to both start and dev, removed `--disable-gpu`
- Updated `package.json` author to `J. Michaels`, added repository and homepage URLs (sanchez314c/repo-grid)
- Updated `LICENSE` copyright to `J. Michaels`

### Added
- `run-source-linux.sh` — regenerated with 3 random ports (50347, 53447, 60733), all compliance features
- `run-source-mac.sh` — new macOS launcher with port management and zombie cleanup
- `run-source-windows.bat` — new Windows launcher with port management and zombie cleanup
- `CLAUDE.md` — project context for AI assistants
- `AGENTS.md` — identical copy of CLAUDE.md for agent compatibility
- `VERSION_MAP.md` — version layout documentation
- `.gitignore` — standard Node/Electron ignore rules
- `.editorconfig` — standard editor configuration
- `.nvmrc` — Node.js 24 version pin
- `docs/DOCUMENTATION_INDEX.md` — master index of all documentation
- `docs/TECHSTACK.md` — full tech stack reference
- `archive/`, `legacy/`, `tests/` directories with `.gitkeep` anchors
- Timestamped backup created at `archive/20260314_161519.tar.gz`

## [1.0.0] - 2026-03-07 @ Initial Release

### Added
- Full Electron app with Neo-Noir Glass Monitor design system
- Repo scanner engine: scans directories for 17+ completeness criteria
- File detection: README, LICENSE, CHANGELOG, .gitignore, .git, tests, icons, screenshots, run scripts, CONTRIBUTING, SECURITY, .github, CI/CD, Docker, .env.example
- Package.json parsing: dependencies, dev dependencies, version, description
- Stack detection from dependencies and file extensions (30+ technologies)
- Category auto-detection: Desktop App, Web App, API/Backend, CLI Tool, Library/SDK, AI/ML Pipeline, etc.
- Domain classification: AI & LLM, Security & OSINT, Media & Creative, DevTools, etc.
- LOC counting with smart directory/file exclusions
- Git info extraction: branch, remote, last commit, uncommitted changes, total commits
- Completeness scoring: weighted 0-100 across Documentation (25pts), Project Hygiene (25pts), Code Quality (25pts), Polish (25pts)
- Tier derivation: T1 (80+), T2 (60-79), T3 (40-59), T4 (<40)
- Grid view with cards showing name, description, stack badges, completeness bar, tier badge, category, LOC
- List view with sortable table columns
- Sidebar filters: Tier, Category, Domain, Stack chips with counts, completeness range slider
- Search across name, description, stack, category, domain
- Sort by score, name, LOC, commits (ascending/descending)
- Detail panel: slides in 420px on card click, shows full info, file checklist, git status, action buttons
- Action buttons: Open in VS Code, Terminal, File Manager, GitHub
- Export to JSON (compatible with PORTFOLIO-INVENTORY.json format)
- About modal with app info
- Settings modal with scan directory selector
- Status bar with repo count and scan status
- Scan progress overlay with animated progress bar
- Results caching via electron-store (instant reload on reopen)
- run-source-linux.sh with zombie cleanup, sandbox fix, dependency checking
