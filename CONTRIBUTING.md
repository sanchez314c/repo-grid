# Contributing to RepoGrid

Thanks for wanting to contribute. Here's everything you need to get started.

## Dev setup

```bash
git clone https://github.com/sanchez314c/repo-grid.git
cd repo-grid
npm install
./run-source-linux.sh --dev
```

The `--dev` flag launches with DevTools open. The renderer runs in the Chromium DevTools console, the main process logs to `~/.repo-grid/error.log`.

## Project layout

```
src/
  main.js       — Electron main process, IPC handlers, window lifecycle
  preload.js    — Context bridge, exposes electronAPI to renderer
  renderer.js   — All UI logic: grid, filters, detail panel, modals
  scanner.js    — Repository scanning engine, scoring, stack detection
  index.html    — Single-page app shell, all CSS inline
resources/
  icons/
    icon.png    — App icon
```

## Code conventions

- Plain JavaScript, no TypeScript, no build step. What you edit is what runs.
- `main.js` stays focused on IPC and Electron lifecycle. Business logic belongs in `scanner.js`.
- All IPC channels go through `preload.js` via `contextBridge.exposeInMainWorld`. Never use `nodeIntegration: true`.
- CSS custom properties live at the top of `index.html` in the `:root` block. Follow the Neo-Noir Glass Monitor design system (teal/dark palette, glass blur effects).
- No external CSS frameworks. No bundlers. No transpilers.

## Making changes

1. Fork the repo and create a branch: `git checkout -b feature/your-feature`
2. Make your changes
3. Test by running `./run-source-linux.sh` and verifying the behavior you changed
4. Update `CHANGELOG.md` with what you did
5. Open a PR against `main`

## Adding new stack detections

Edit `STACK_PATTERNS` in `src/scanner.js`. Add the technology name as the key and an array of npm package name fragments as the value:

```js
'mytech': ['mytech-package', '@mytech/core'],
```

File extension detection is further down in `scanRepo()` — add a new `fileExtensions.has('.ext')` check there.

## Adding new scoring criteria

`calculateCompleteness()` in `src/scanner.js` is the scoring function. It takes the repo result object and increments a score counter. Add new criteria with appropriate point values keeping the total possible at 100.

## Reporting issues

Use the bug report template in `.github/ISSUE_TEMPLATE/bug_report.md`. Include your OS, Node version, and what directory you're scanning.

## Code of conduct

This project follows the [Contributor Covenant](CODE_OF_CONDUCT.md). Be decent.
