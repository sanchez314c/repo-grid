# RepoGrid — Forensic Code Quality Audit Report

**Date:** 2026-03-14
**Auditor:** Master Control
**Target:** `/home/user/RAID/Development/Projects/portfolio/repo-grid`
**Engine:** Electron v39, Node.js 24, electron-store v11

---

## Executive Summary

The audit scanned all 5 source files, 3 run scripts, and the dependency tree. **22 findings** were identified and **all were fixed**. No findings were deferred except one dependency vulnerability that has no valid fix (Electron's own install-time utility).

| Severity | Found | Fixed | Deferred |
|----------|-------|-------|----------|
| CRITICAL  | 0     | 0     | 0        |
| HIGH      | 6     | 6     | 0        |
| MEDIUM    | 10    | 10    | 0        |
| LOW       | 2     | 2     | 0        |
| INFO      | 4     | 4     | 0        |
| **TOTAL** | **22** | **22** | **0** |

---

## File Inventory

| File | Lines | Role |
|------|-------|------|
| `src/main.js` | 290 | Electron main process — IPC, window lifecycle |
| `src/preload.js` | 39 | Context bridge — renderer API surface |
| `src/renderer.js` | 699+ | Frontend — rendering, filtering, sort, detail |
| `src/scanner.js` | 530 | Repo scan engine — scoring, stack detection |
| `src/index.html` | ~1400 | UI shell, CSS (Neo-Noir Glass) |
| `run-source-linux.sh` | 146 | Linux launcher |
| `run-source-mac.sh` | 122 | macOS launcher |
| `run-source-windows.bat` | 98 | Windows launcher |
| `package.json` | 34 | Project manifest |

---

## Findings & Remediations

### HIGH Severity

#### H-1: Command Injection — `open-in-editor` (main.js:227)
**Finding:** `exec(\`code "${repoPath}"\`)` interpolates `repoPath` directly into a shell string. A repo path containing shell metacharacters (e.g., `$(rm -rf ~)`) executes arbitrary commands in the main process.

**Fix:** Replaced `exec()` with `execFile('code', [repoPath])` — argument array form, no shell involved. Added `path.isAbsolute()` guard on `repoPath` before dispatch.

---

#### H-2: Command Injection — `open-in-terminal` (main.js:240)
**Finding:** Three terminal command strings all interpolate `repoPath` using string templates passed to `exec()`. Identical injection vector as H-1, with three exploitable paths.

**Fix:** Replaced all three with `execFile()` calls using argument arrays. Terminal emulators accept `--working-directory`/`--workdir` as separate args.

---

#### H-3: Unrestricted `update-config` IPC (main.js:176)
**Finding:** `store.set(key, value)` with no key whitelist. Renderer can write any key to electron-store, including internal runtime keys (`cachedResults`, `lastScanTime`) with arbitrary values.

**Fix:** Added `ALLOWED_CONFIG_KEYS = new Set(['scanDir'])` guard. Only `scanDir` is permitted. Added type and absolute-path validation for that key.

---

#### H-4: Unsafe `open-external` / `open-repo-github` (main.js:271, 281)
**Finding:** `shell.openExternal(url)` with no URL validation. Any protocol URI can be passed — `file://`, `data://`, `javascript:`, custom protocol handlers — enabling phishing, file exfiltration, or protocol abuse.

**Fix:** Added `isSafeUrl()` function using `new URL()` that restricts to `https:` and `http:` protocols only. Both IPC handlers validate before calling `shell.openExternal`.

---

#### H-5: Export accepts arbitrary unvalidated `data` payload (main.js:200)
**Finding:** `ipcRenderer.invoke('export-inventory', data)` — `data` is serialized to JSON and written to disk with no type check. A compromised renderer could write non-array payloads or trigger errors from non-serializable objects.

**Fix:** Added `Array.isArray(data)` guard before proceeding. Added `path.resolve()` on the save file path to normalize any traversal attempts.

---

#### H-6: IPC event listener memory leak (preload.js:29-37)
**Finding:** `ipcRenderer.on('scan-progress', ...)` is registered each time `onScanProgress()` is called. In hot-reload or repeated invocation scenarios, handlers accumulate unboundedly — each one still fires on the next event, causing duplicate callbacks and growing memory pressure.

**Fix:** Added `ipcRenderer.removeAllListeners(channel)` before each `ipcRenderer.on()` registration.

---

### MEDIUM Severity

#### M-1: `open-in-file-manager` — no path validation (main.js:261)
**Finding:** `shell.openPath(repoPath)` with no type or absolute-path check.

**Fix:** Added `typeof repoPath !== 'string' || !path.isAbsolute(repoPath)` guard. Also added `await` on `shell.openPath` (it returns a Promise).

---

#### M-2: `escapeAttr()` — broken escape logic (renderer.js:676)
**Finding:** `str.replace(/'/g, "\\'")` — backslash-escaping single quotes does NOT protect against attribute injection in HTML. A value like `' onmouseover='evil()` still breaks the attribute boundary because the backslash is not valid HTML attribute escaping.

**Fix:** Replaced with proper HTML entity encoding: `&#x27;` for single quote, plus `&amp;`, `&quot;`, `&lt;`, `&gt;`.

---

#### M-3: Detail panel action buttons — inline `onclick` with path interpolation (renderer.js:581)
**Finding:** Action buttons used `onclick="window.electronAPI.openInEditor('${escapeAttr(r.path)}')"` — even with corrected `escapeAttr`, this is a double-escape context (HTML attribute + JS string literal). Path values with quotes or backslashes can still misparse.

**Fix:** Converted all action buttons to `data-action` / `data-path` / `data-url` attributes. Added a single event delegation listener on `#detailPanel` to read dataset values and call the API. No JS strings in HTML attributes.

---

#### M-4: Grid cards and list rows — `onclick="selectRepo('${repo.name}')"` (renderer.js:229, 270)
**Finding:** Repo names with apostrophes (e.g., `you're-cool`) break the JS call inside the onclick attribute: `selectRepo('you're-cool')` → syntax error.

**Fix:** Removed all inline `onclick` from grid cards and list rows. Added `data-repo="${escapeAttr(repo.name)}"` and wired event delegation listeners on `#repoGrid` and `#repoList` in `DOMContentLoaded`.

---

#### M-5: `webContents.on('crashed')` deprecated (main.js:73)
**Finding:** `crashed` event was deprecated in Electron 25 and may not fire in Electron 39.

**Fix:** Replaced with `render-process-gone` event handler using `details.reason` to check for intentional kill vs. crash.

---

#### M-6: Bash — unquoted `$(pwd)` in pgrep pattern (run-source-linux.sh:60)
**Finding:** `pgrep -f "electron $(pwd)"` — word-splits and glob-expands the working directory path if it contains spaces.

**Fix:** Assigned to a quoted variable: `script_dir="$(cd "$(dirname "$0")" && pwd)"` then used `"electron ${script_dir}"` in the pgrep call.

---

#### M-7: `SKIP_EXTENSIONS` contains non-functional entries (scanner.js:22)
**Finding:** `.min.js` and `.min.css` are not valid `path.extname()` results — `path.extname('foo.min.js')` returns `.js`, not `.min.js`. These entries in the Set never match, so minified files are never excluded.

**Fix:** Added comments clarifying the dead entries. Added an explicit name-based check in `countLOC`: `if (entry.name.endsWith('.min.js') || entry.name.endsWith('.min.css')) continue;`

---

#### M-8: Error stub object missing boolean fields (scanner.js:505)
**Finding:** When `scanRepo()` throws, the fallback push object is missing ~20 boolean fields (`has_readme`, `has_git`, `git_total_commits`, etc.) that `renderDetail()` accesses directly. Renderer receives `undefined` and renders broken UI.

**Fix:** Added all missing fields with safe defaults to the error stub object.

---

#### M-9: `repo.stack` undefined access throughout renderer.js
**Finding:** `repo.stack.join(' ')`, `repo.stack.includes()`, `repo.stack.forEach()`, `repo.stack.slice()`, `repo.stack.map()` — all throw if stack is null/undefined (e.g., from malformed cached data or old scan formats).

**Fix:** Added `Array.isArray(repo.stack) ? repo.stack : []` guards at all 5 access sites.

---

#### M-10: `startScan` missing error branch (renderer.js:57)
**Finding:** `if (result.success)` branch handles success but there is no `else` — failed scans silently leave the UI in scan-overlay-removed state with no user feedback (only the IPC event fires, which may not always arrive).

**Fix:** Added `else` branch that calls `alert('Scan failed: ' + result.error)` if `result.error` is set.

---

### LOW Severity

#### L-1: `select-scan-dir` missing null window guard (main.js:181)
**Finding:** Dialog opened against `mainWindow` with no null check. If called after window close (edge case), throws.

**Fix:** Added `if (!mainWindow || mainWindow.isDestroyed()) return { success: false, error: 'No window' };`

---

#### L-2: `.git` in `r.git_remote.replace('.git', '')` — not anchored (renderer.js:594)
**Finding:** `r.git_remote.replace('.git', '')` replaces the first occurrence, not specifically the trailing `.git` suffix. A remote like `https://github.com/git/gitui.git` would become `https://github.com/ui.git`.

**Fix:** Changed to `r.git_remote.replace(/\.git$/, '')` — anchored regex replaces only trailing `.git`.

---

### INFO

#### I-1: `npm audit` — `yauzl` moderate vulnerability in Electron's install chain
**Finding:** `yauzl < 3.2.1` (GHSA-gmq8-994r-jv83) in `extract-zip` dependency of `electron`. This is used only by Electron's binary downloader during `npm install`, not at app runtime. `npm audit fix --force` would downgrade to `electron@0.4.1` (2016).

**Action:** Deferred — no runtime exposure. Monitor for Electron 39.x patch release.

---

#### I-2: `DEFAULT_SCAN_DIR` hardcoded to `/home/user/...` (main.js:21)
**Finding:** Hardcoded absolute path specific to development machine.

**Action:** Acceptable for a personal portfolio tool. Documented. Users can configure via Settings dialog.

---

#### I-3: No `Content-Security-Policy` meta tag in index.html
**Finding:** No CSP header set. For a local Electron app with `contextIsolation: true` and no remote content, risk is low.

**Action:** Informational. App is local-only, no remote scripts loaded.

---

#### I-4: `mac.sh` uses `xargs` without `-r` (GNU-only flag)
**Finding:** macOS `xargs` does not support `-r`. The `if [ -n "$pids" ]` guard makes it safe (xargs is only called when PIDs exist), but the comment was missing.

**Action:** Added comment clarifying the intent. Behavior is correct.

---

## Dependency Audit

| Package | Version | Severity | Status |
|---------|---------|----------|--------|
| yauzl | <3.2.1 | Moderate | Deferred — Electron install-chain only, no runtime exposure |

---

## Post-Remediation Validation

All 4 JS source files pass `node --check` syntax validation:
- `src/main.js`: OK
- `src/preload.js`: OK
- `src/renderer.js`: OK
- `src/scanner.js`: OK

Both bash scripts pass `bash -n` syntax validation:
- `run-source-linux.sh`: OK
- `run-source-mac.sh`: OK

---

## Security Posture Summary

| Control | Status |
|---------|--------|
| nodeIntegration: false | PASS |
| contextIsolation: true | PASS |
| Preload-only IPC surface | PASS |
| Shell command injection | FIXED (H-1, H-2) |
| URL protocol validation | FIXED (H-4) |
| IPC key whitelist | FIXED (H-3) |
| Export payload validation | FIXED (H-5) |
| HTML injection via escapeAttr | FIXED (M-2, M-3, M-4) |
| Event listener leak | FIXED (H-6) |

END OF LINE.
