# Installation

Full setup guide covering system requirements, configuration options, and running from source.

## System requirements

| Requirement | Minimum | Notes |
|---|---|---|
| OS | Linux | Ubuntu 20.04+ recommended |
| Node.js | 18.x | Check with `node --version` |
| npm | 9.x | Bundled with Node.js |
| Git | Any | Required for git stats per repo |
| Electron | 39.x | Installed via npm |

VS Code is optional but needed for the "Open in Editor" action button. If `code` is not on PATH, the action falls back to `xdg-open`.

## Install Node.js (if needed)

Via NVM (recommended):

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
source ~/.bashrc
nvm install 20
nvm use 20
```

Via system package manager:

```bash
# Ubuntu/Debian
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
```

## Install RepoGrid

```bash
git clone https://github.com/sanchez314c/repo-grid.git
cd repo-grid
npm install
```

`npm install` pulls Electron 39 and electron-store. The Electron binary is about 200MB and will be cached in `node_modules`.

## Linux sandbox fix

On some Linux configurations, Electron's sandbox requires unprivileged user namespaces. The `run-source-linux.sh` script handles this automatically, but if you run `npx electron .` directly you may need:

```bash
sudo sysctl -w kernel.unprivileged_userns_clone=1
```

To make it persistent across reboots:

```bash
echo 'kernel.unprivileged_userns_clone=1' | sudo tee /etc/sysctl.d/99-electron.conf
sudo sysctl -p /etc/sysctl.d/99-electron.conf
```

Alternatively, always launch via `./run-source-linux.sh` which passes `--no-sandbox` to Electron.

## Configuration

Settings are persisted via `electron-store` in:

```
~/.config/repo-grid/config.json   # typical Linux location
```

| Setting | Key | Default |
|---|---|---|
| Scan directory | `scanDir` | `/home/user/RAID/Development/Projects/portfolio` |
| Cached scan results | `cachedResults` | (auto-populated on scan) |
| Last scan timestamp | `lastScanTime` | (auto-populated on scan) |

To reset all settings, delete the config file:

```bash
rm ~/.config/repo-grid/config.json
```

## Running

Production mode:

```bash
./run-source-linux.sh
```

Development mode (DevTools open):

```bash
./run-source-linux.sh --dev
```

Direct Electron invocation (if you prefer):

```bash
npx electron . --no-sandbox
```

## Logs

| Path | Content |
|---|---|
| `~/.repo-grid/error.log` | Main process errors and unresponsive window events |

## Updating

```bash
cd repo-grid
git pull
npm install
./run-source-linux.sh
```

## Uninstalling

```bash
rm -rf repo-grid/
rm -rf ~/.repo-grid/
rm ~/.config/repo-grid/config.json
```
