# Quick Start

Get RepoGrid running in under two minutes.

## 1. Clone and install

```bash
git clone https://github.com/sanchez314c/repo-grid.git
cd repo-grid
npm install
```

## 2. Launch

```bash
./run-source-linux.sh
```

The script handles:
- Killing any orphaned Electron processes from previous runs
- Installing dependencies if `node_modules` is missing
- Fixing the Linux unprivileged namespace sandbox setting
- Launching the app with `--no-sandbox`

## 3. First scan

1. Click the **gear icon** (Settings) in the top-right
2. Click **Select Directory** and pick your portfolio folder — the root folder containing all your repos as subdirectories
3. Click **Save**
4. Click the **Scan** button in the header

Scanning typically takes a few seconds per repo depending on LOC count. Results are cached, so subsequent launches load instantly.

## 4. Explore

- Filter by Tier, Category, Domain, or Stack using the left sidebar
- Search by name, description, or stack in the search bar
- Click any card to open the detail panel
- Use the action buttons in the detail panel to open repos in VS Code, terminal, or file manager

## Troubleshooting

**App doesn't open / crashes immediately**

Run:
```bash
sudo sysctl -w kernel.unprivileged_userns_clone=1
./run-source-linux.sh
```

**"Cannot read directory" error**

The selected scan directory doesn't exist or you don't have read permission. Pick a different directory in Settings.

**Repos show score 0 / not detected**

Each subdirectory of the scan folder is treated as a repo. Make sure your repos are direct children of the folder you selected, not nested deeper.

**Error log**

Main process errors are logged to `~/.repo-grid/error.log`.

## Dev mode

```bash
./run-source-linux.sh --dev
```

Opens with Chromium DevTools attached to the renderer. Main process logs go to `~/.repo-grid/error.log`.
