// ═══════════════════════════════════════════════════════════════
// RepoGrid — Renderer Process
// ═══════════════════════════════════════════════════════════════

let allRepos = [];
let filteredRepos = [];
let currentView = 'grid';
let selectedRepo = null;
let activeFilters = {
  categories: [],
  stacks: [],
  tiers: [],
  domains: [],
  minScore: 0,
};

// ─── INITIALIZATION ───────────────────────────────────────────

document.addEventListener('DOMContentLoaded', async () => {
  // Load cached results
  const cached = await window.electronAPI.getCachedResults();
  if (cached && cached.data && cached.data.length > 0) {
    allRepos = cached.data;
    applyFilters();
    buildSidebar();
    updateStatusBar();
    document.getElementById('emptyState').style.display = 'none';
    showCurrentView();
  }

  // Load config for settings
  const config = await window.electronAPI.getConfig();
  document.getElementById('settingsScanDir').value = config.scanDir || '';
  if (config.lastScanTime) {
    document.getElementById('settingsLastScan').textContent = new Date(config.lastScanTime).toLocaleString();
  }

  // Event delegation for grid and list — avoids onclick string injection with repo names
  document.getElementById('repoGrid').addEventListener('click', (e) => {
    const card = e.target.closest('[data-repo]');
    if (card) selectRepo(card.dataset.repo);
  });
  document.getElementById('repoList').addEventListener('click', (e) => {
    const row = e.target.closest('[data-repo]');
    if (row) selectRepo(row.dataset.repo);
  });

  // Event delegation for detail panel action buttons — avoids onclick string injection
  document.getElementById('detailPanel').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    const repoPath = btn.dataset.path;
    const url = btn.dataset.url;
    if (action === 'open-editor' && repoPath) await window.electronAPI.openInEditor(repoPath);
    if (action === 'open-terminal' && repoPath) await window.electronAPI.openInTerminal(repoPath);
    if (action === 'open-files' && repoPath) await window.electronAPI.openInFileManager(repoPath);
    if (action === 'open-github' && url) await window.electronAPI.openExternal(url);
  });

  // Listen for scan progress
  window.electronAPI.onScanProgress((progress) => {
    document.getElementById('scanProgressFill').style.width = progress.percentage + '%';
    document.getElementById('scanProgressText').textContent = `${progress.current}/${progress.total} — ${progress.name}`;
    document.getElementById('scanSubtitle').textContent = `Scanning: ${progress.name}`;
  });

  window.electronAPI.onScanComplete((data) => {
    document.getElementById('scanOverlay').classList.remove('active');
  });

  window.electronAPI.onScanError((error) => {
    document.getElementById('scanOverlay').classList.remove('active');
    alert('Scan failed: ' + error);
  });
});

// ─── SCANNING ─────────────────────────────────────────────────

async function startScan() {
  document.getElementById('scanOverlay').classList.add('active');
  document.getElementById('scanProgressFill').style.width = '0%';
  document.getElementById('scanProgressText').textContent = '0%';
  document.getElementById('scanSubtitle').textContent = 'Analyzing portfolio directory';

  const result = await window.electronAPI.scanRepos();

  document.getElementById('scanOverlay').classList.remove('active');

  if (result.success) {
    allRepos = result.data;
    applyFilters();
    buildSidebar();
    updateStatusBar();
    document.getElementById('emptyState').style.display = 'none';
    showCurrentView();

    // Update settings last scan time
    const config = await window.electronAPI.getConfig();
    if (config.lastScanTime) {
      document.getElementById('settingsLastScan').textContent = new Date(config.lastScanTime).toLocaleString();
    }
  } else {
    // Surface scan error to user if not already shown via event
    if (result.error) {
      alert('Scan failed: ' + result.error);
    }
  }
}

// ─── FILTERING & SORTING ──────────────────────────────────────

function applyFilters() {
  const searchTerm = document.getElementById('searchInput').value.toLowerCase().trim();
  const sortValue = document.getElementById('sortSelect').value;

  filteredRepos = allRepos.filter(repo => {
    // Search
    if (searchTerm) {
      const stack = Array.isArray(repo.stack) ? repo.stack : [];
      const searchable = `${repo.name} ${repo.display_name} ${repo.description} ${stack.join(' ')} ${repo.category} ${repo.domain}`.toLowerCase();
      if (!searchable.includes(searchTerm)) return false;
    }

    // Category filter
    if (activeFilters.categories.length > 0) {
      if (!activeFilters.categories.includes(repo.category)) return false;
    }

    // Stack filter
    if (activeFilters.stacks.length > 0) {
      const repoStack = Array.isArray(repo.stack) ? repo.stack : [];
      if (!activeFilters.stacks.some(s => repoStack.includes(s))) return false;
    }

    // Tier filter
    if (activeFilters.tiers.length > 0) {
      if (!activeFilters.tiers.includes(repo.tier)) return false;
    }

    // Domain filter
    if (activeFilters.domains.length > 0) {
      if (!activeFilters.domains.includes(repo.domain)) return false;
    }

    // Min score
    if (repo.completeness_score < activeFilters.minScore) return false;

    return true;
  });

  // Sort
  const [field, direction] = sortValue.split('-');
  filteredRepos.sort((a, b) => {
    let aVal, bVal;
    switch (field) {
      case 'score': aVal = a.completeness_score; bVal = b.completeness_score; break;
      case 'name': aVal = a.name.toLowerCase(); bVal = b.name.toLowerCase(); break;
      case 'loc': aVal = a.loc; bVal = b.loc; break;
      case 'commits': aVal = a.git_total_commits || 0; bVal = b.git_total_commits || 0; break;
      default: aVal = a.completeness_score; bVal = b.completeness_score;
    }
    if (typeof aVal === 'string') {
      return direction === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
    }
    return direction === 'asc' ? aVal - bVal : bVal - aVal;
  });

  renderCurrentView();
  updateStatusBar();
}

function toggleFilter(type, value) {
  const arr = activeFilters[type];
  const idx = arr.indexOf(value);
  if (idx >= 0) {
    arr.splice(idx, 1);
  } else {
    arr.push(value);
  }
  applyFilters();
  updateFilterChips();
}

function setMinScore(value) {
  activeFilters.minScore = parseInt(value, 10);
  document.getElementById('rangeValue').textContent = value + '+';
  applyFilters();
}

function clearAllFilters() {
  activeFilters = { categories: [], stacks: [], tiers: [], domains: [], minScore: 0 };
  document.getElementById('searchInput').value = '';
  const rangeEl = document.getElementById('scoreRange');
  if (rangeEl) { rangeEl.value = 0; }
  const rangeValEl = document.getElementById('rangeValue');
  if (rangeValEl) { rangeValEl.textContent = '0+'; }
  applyFilters();
  updateFilterChips();
}

function updateFilterChips() {
  document.querySelectorAll('.filter-chip').forEach(chip => {
    const type = chip.dataset.type;
    const value = chip.dataset.value;
    if (type && value) {
      chip.classList.toggle('active', activeFilters[type].includes(value));
    }
  });
}

// ─── VIEW SWITCHING ───────────────────────────────────────────

function setView(view) {
  currentView = view;
  document.getElementById('gridViewBtn').classList.toggle('active', view === 'grid');
  document.getElementById('listViewBtn').classList.toggle('active', view === 'list');
  showCurrentView();
  renderCurrentView();
}

function showCurrentView() {
  const grid = document.getElementById('repoGrid');
  const list = document.getElementById('repoList');
  if (currentView === 'grid') {
    grid.style.display = '';
    list.style.display = 'none';
  } else {
    grid.style.display = 'none';
    list.style.display = '';
  }
}

function renderCurrentView() {
  if (currentView === 'grid') {
    renderGrid();
  } else {
    renderList();
  }
}

// ─── GRID RENDERING ──────────────────────────────────────────

function renderGrid() {
  const container = document.getElementById('repoGrid');
  if (filteredRepos.length === 0) {
    container.innerHTML = '<div style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 40px;">No repos match current filters</div>';
    return;
  }

  container.innerHTML = filteredRepos.map(repo => {
    const tierClass = 'tier-' + repo.tier.toLowerCase();
    const barColor = getScoreColor(repo.completeness_score);
    const stackBadges = (Array.isArray(repo.stack) ? repo.stack : []).slice(0, 5).map((s, i) => {
      const cls = i % 3 === 1 ? 'purple' : i % 3 === 2 ? 'blue' : '';
      return `<span class="stack-badge ${cls}">${s}</span>`;
    }).join('');

    return `
      <div class="repo-card ${selectedRepo && selectedRepo.name === repo.name ? 'selected' : ''}"
           data-repo="${escapeAttr(repo.name)}">
        <div class="repo-card-header">
          <div class="repo-card-name">${escapeHtml(repo.display_name || repo.name)}</div>
          <span class="repo-card-tier ${tierClass}">${repo.tier}</span>
        </div>
        <div class="repo-card-desc">${escapeHtml(repo.description || 'No description')}</div>
        <div class="repo-card-stack">${stackBadges}</div>
        <div class="repo-card-meta">
          <span class="repo-card-category">${escapeHtml(repo.category)}</span>
          <span class="repo-card-loc">${formatNumber(repo.loc)} LOC</span>
        </div>
        <div class="completeness-bar-wrap">
          <div class="completeness-bar-bg">
            <div class="completeness-bar-fill" style="width: ${repo.completeness_score}%; background: ${barColor};"></div>
          </div>
          <div class="completeness-label">
            <span>Completeness</span>
            <span>${repo.completeness_score}%</span>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// ─── LIST RENDERING ──────────────────────────────────────────

function renderList() {
  const tbody = document.getElementById('repoListBody');
  if (filteredRepos.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 40px;">No repos match current filters</td></tr>';
    return;
  }

  tbody.innerHTML = filteredRepos.map(repo => {
    const tierClass = 'tier-' + repo.tier.toLowerCase();
    const barColor = getScoreColor(repo.completeness_score);
    const stackStr = (Array.isArray(repo.stack) ? repo.stack : []).slice(0, 3).join(', ');

    return `
      <tr class="${selectedRepo && selectedRepo.name === repo.name ? 'selected' : ''}"
          data-repo="${escapeAttr(repo.name)}">
        <td style="font-weight: 500; color: var(--text-heading);">${escapeHtml(repo.display_name || repo.name)}</td>
        <td style="color: var(--text-muted); font-size: 12px;">${escapeHtml(repo.category)}</td>
        <td style="color: var(--text-muted); font-size: 12px;">${escapeHtml(stackStr)}</td>
        <td>
          <span class="list-completeness-bar">
            <span class="list-completeness-fill" style="width: ${repo.completeness_score}%; background: ${barColor};"></span>
          </span>
          <span style="font-size: 12px; color: var(--text-secondary);">${repo.completeness_score}</span>
        </td>
        <td><span class="repo-card-tier ${tierClass}" style="font-size: 10px;">${repo.tier}</span></td>
        <td style="font-family: monospace; color: var(--text-dim); font-size: 12px;">${formatNumber(repo.loc)}</td>
        <td style="font-family: monospace; color: var(--text-dim); font-size: 12px;">${repo.git_total_commits || 0}</td>
      </tr>
    `;
  }).join('');
}

function sortByColumn(col) {
  const select = document.getElementById('sortSelect');
  const currentSort = select.value;
  const colMap = {
    'name': 'name',
    'completeness_score': 'score',
    'loc': 'loc',
    'git_total_commits': 'commits',
  };

  const sortField = colMap[col] || 'score';
  const currentDir = currentSort.endsWith('-asc') ? 'asc' : 'desc';
  const newDir = currentSort.startsWith(sortField) ? (currentDir === 'asc' ? 'desc' : 'asc') : 'desc';

  select.value = sortField + '-' + newDir;
  applyFilters();
}

// ─── SIDEBAR ──────────────────────────────────────────────────

function buildSidebar() {
  const sidebar = document.getElementById('sidebarFilters');

  // Collect unique values
  const categories = {};
  const stacks = {};
  const tiers = { T1: 0, T2: 0, T3: 0, T4: 0 };
  const domains = {};

  allRepos.forEach(repo => {
    categories[repo.category] = (categories[repo.category] || 0) + 1;
    (Array.isArray(repo.stack) ? repo.stack : []).forEach(s => { stacks[s] = (stacks[s] || 0) + 1; });
    if (tiers[repo.tier] !== undefined) tiers[repo.tier]++;
    domains[repo.domain] = (domains[repo.domain] || 0) + 1;
  });

  // Sort stacks by count
  const sortedStacks = Object.entries(stacks).sort((a, b) => b[1] - a[1]).slice(0, 20);
  const sortedCategories = Object.entries(categories).sort((a, b) => b[1] - a[1]);
  const sortedDomains = Object.entries(domains).sort((a, b) => b[1] - a[1]);

  sidebar.innerHTML = `
    <div class="filter-section">
      <div class="filter-section-title">Tier</div>
      <div class="filter-chips">
        ${Object.entries(tiers).map(([tier, count]) =>
          `<button class="filter-chip ${activeFilters.tiers.includes(tier) ? 'active' : ''}"
                   data-type="tiers" data-value="${tier}"
                   onclick="toggleFilter('tiers', '${tier}')">
            ${tier}<span class="chip-count">${count}</span>
          </button>`
        ).join('')}
      </div>
    </div>

    <div class="filter-divider"></div>

    <div class="filter-section">
      <div class="filter-section-title">Category</div>
      <div class="filter-chips">
        ${sortedCategories.map(([cat, count]) =>
          `<button class="filter-chip ${activeFilters.categories.includes(cat) ? 'active' : ''}"
                   data-type="categories" data-value="${cat}"
                   onclick="toggleFilter('categories', '${escapeAttr(cat)}')">
            ${escapeHtml(cat)}<span class="chip-count">${count}</span>
          </button>`
        ).join('')}
      </div>
    </div>

    <div class="filter-divider"></div>

    <div class="filter-section">
      <div class="filter-section-title">Domain</div>
      <div class="filter-chips">
        ${sortedDomains.map(([dom, count]) =>
          `<button class="filter-chip ${activeFilters.domains.includes(dom) ? 'active' : ''}"
                   data-type="domains" data-value="${dom}"
                   onclick="toggleFilter('domains', '${escapeAttr(dom)}')">
            ${escapeHtml(dom)}<span class="chip-count">${count}</span>
          </button>`
        ).join('')}
      </div>
    </div>

    <div class="filter-divider"></div>

    <div class="filter-section">
      <div class="filter-section-title">Stack</div>
      <div class="filter-chips">
        ${sortedStacks.map(([tech, count]) =>
          `<button class="filter-chip ${activeFilters.stacks.includes(tech) ? 'active' : ''}"
                   data-type="stacks" data-value="${tech}"
                   onclick="toggleFilter('stacks', '${escapeAttr(tech)}')">
            ${escapeHtml(tech)}<span class="chip-count">${count}</span>
          </button>`
        ).join('')}
      </div>
    </div>

    <div class="filter-divider"></div>

    <div class="filter-section">
      <div class="filter-section-title">Min Score</div>
      <div class="filter-range">
        <input type="range" id="scoreRange" min="0" max="100" value="${activeFilters.minScore}"
               oninput="setMinScore(this.value)">
        <div class="range-value" id="rangeValue">${activeFilters.minScore}+</div>
      </div>
    </div>

    <div class="filter-divider"></div>

    <div class="filter-section" style="text-align: center;">
      <button class="filter-chip" onclick="clearAllFilters()" style="color: var(--error); border-color: rgba(239,68,68,0.3);">
        Clear All Filters
      </button>
    </div>

    <div class="sidebar-stats">
      <div class="sidebar-stat">
        <span>Total Repos</span>
        <span class="stat-value">${allRepos.length}</span>
      </div>
      <div class="sidebar-stat">
        <span>Showing</span>
        <span class="stat-value">${filteredRepos.length}</span>
      </div>
      <div class="sidebar-stat">
        <span>Total LOC</span>
        <span class="stat-value">${formatNumber(allRepos.reduce((s, r) => s + (r.loc || 0), 0))}</span>
      </div>
      <div class="sidebar-stat">
        <span>Avg Score</span>
        <span class="stat-value">${allRepos.length ? Math.round(allRepos.reduce((s, r) => s + r.completeness_score, 0) / allRepos.length) : 0}</span>
      </div>
    </div>
  `;
}

// ─── DETAIL PANEL ─────────────────────────────────────────────

function selectRepo(name) {
  selectedRepo = allRepos.find(r => r.name === name) || null;
  if (!selectedRepo) return;

  document.getElementById('detailPanel').classList.add('open');
  document.getElementById('detailTitle').textContent = selectedRepo.display_name || selectedRepo.name;

  renderDetail();
  renderCurrentView(); // Update selection highlight
}

function closeDetail() {
  document.getElementById('detailPanel').classList.remove('open');
  selectedRepo = null;
  renderCurrentView();
}

function renderDetail() {
  if (!selectedRepo) return;
  const r = selectedRepo;
  const body = document.getElementById('detailBody');

  const fileChecklist = [
    ['README', r.has_readme],
    ['LICENSE', r.has_license],
    ['CHANGELOG', r.has_changelog],
    ['.gitignore', r.has_gitignore],
    ['.git', r.has_git],
    ['Tests', r.has_tests],
    ['Icons', r.has_icons],
    ['Screenshots', r.has_screenshots],
    ['Run Script', r.has_run_script],
    ['CONTRIBUTING', r.has_contributing],
    ['SECURITY', r.has_security],
    ['.github', r.has_github_dir],
    ['CI/CD', r.has_ci],
    ['Docker', r.has_docker],
    ['.env.example', r.has_env_example],
  ];

  const barColor = getScoreColor(r.completeness_score);
  const tierClass = 'tier-' + r.tier.toLowerCase();

  body.innerHTML = `
    <div class="detail-section">
      <div class="detail-section-title">Description</div>
      <div class="detail-description">${escapeHtml(r.description || 'No description available')}</div>
    </div>

    <div class="detail-section">
      <div class="detail-section-title">Score &amp; Tier</div>
      <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 8px;">
        <span style="font-size: 28px; font-weight: 700; color: ${barColor};">${r.completeness_score}</span>
        <span class="repo-card-tier ${tierClass}" style="font-size: 13px; padding: 4px 12px;">${r.tier}</span>
      </div>
      <div class="completeness-bar-bg" style="height: 6px;">
        <div class="completeness-bar-fill" style="width: ${r.completeness_score}%; background: ${barColor}; height: 100%;"></div>
      </div>
    </div>

    <div class="detail-section">
      <div class="detail-section-title">Stack</div>
      <div class="detail-stack-badges">
        ${(Array.isArray(r.stack) ? r.stack : []).map((s, i) => {
          const cls = i % 3 === 1 ? 'purple' : i % 3 === 2 ? 'blue' : '';
          return `<span class="stack-badge ${cls}">${escapeHtml(s)}</span>`;
        }).join('')}
      </div>
    </div>

    <div class="detail-section">
      <div class="detail-section-title">Metrics</div>
      <div class="detail-meta-grid">
        <div class="detail-meta-item">
          <div class="detail-meta-label">Category</div>
          <div class="detail-meta-value">${escapeHtml(r.category)}</div>
        </div>
        <div class="detail-meta-item">
          <div class="detail-meta-label">Domain</div>
          <div class="detail-meta-value">${escapeHtml(r.domain)}</div>
        </div>
        <div class="detail-meta-item">
          <div class="detail-meta-label">LOC</div>
          <div class="detail-meta-value">${formatNumber(r.loc)}</div>
        </div>
        <div class="detail-meta-item">
          <div class="detail-meta-label">Files</div>
          <div class="detail-meta-value">${formatNumber(r.file_count)}</div>
        </div>
        <div class="detail-meta-item">
          <div class="detail-meta-label">Dependencies</div>
          <div class="detail-meta-value">${r.dependencies_count || 0}</div>
        </div>
        <div class="detail-meta-item">
          <div class="detail-meta-label">Dev Deps</div>
          <div class="detail-meta-value">${r.dev_dependencies_count || 0}</div>
        </div>
      </div>
    </div>

    ${r.has_git ? `
    <div class="detail-section">
      <div class="detail-section-title">Git Info</div>
      <div class="detail-git-info">
        <div class="detail-git-row">
          <span class="detail-git-label">Branch</span>
          <span class="detail-git-value">${escapeHtml(r.git_branch || 'N/A')}</span>
        </div>
        <div class="detail-git-row">
          <span class="detail-git-label">Commits</span>
          <span class="detail-git-value">${r.git_total_commits || 0}</span>
        </div>
        <div class="detail-git-row">
          <span class="detail-git-label">Uncommitted</span>
          <span class="detail-git-value" style="color: ${r.git_uncommitted_changes > 0 ? 'var(--warning)' : 'var(--text-dim)'};">${r.git_uncommitted_changes || 0}</span>
        </div>
        <div class="detail-git-row">
          <span class="detail-git-label">Last Commit</span>
          <span class="detail-git-value" title="${escapeAttr(r.git_last_commit)}">${escapeHtml(truncate(r.git_last_commit, 30))}</span>
        </div>
        <div class="detail-git-row">
          <span class="detail-git-label">Last Date</span>
          <span class="detail-git-value">${r.git_last_commit_date ? new Date(r.git_last_commit_date).toLocaleDateString() : 'N/A'}</span>
        </div>
        ${r.git_remote ? `
        <div class="detail-git-row">
          <span class="detail-git-label">Remote</span>
          <span class="detail-git-value" title="${escapeAttr(r.git_remote)}">${escapeHtml(truncate(r.git_remote, 35))}</span>
        </div>
        ` : ''}
      </div>
    </div>
    ` : ''}

    <div class="detail-section">
      <div class="detail-section-title">File Checklist</div>
      <ul class="detail-checklist">
        ${fileChecklist.map(([label, has]) =>
          `<li>
            <span class="${has ? 'check-yes' : 'check-no'}">${has ? '&#10003;' : '&#10007;'}</span>
            <span style="color: ${has ? 'var(--text-secondary)' : 'var(--text-dim)'};">${label}</span>
          </li>`
        ).join('')}
      </ul>
    </div>

    <div class="detail-section">
      <div class="detail-section-title">Actions</div>
      <div class="detail-actions" id="detailActionBtns">
        <button class="detail-action-btn" data-action="open-editor" data-path="${escapeAttr(r.path)}">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          VS Code
        </button>
        <button class="detail-action-btn" data-action="open-terminal" data-path="${escapeAttr(r.path)}">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>
          Terminal
        </button>
        <button class="detail-action-btn" data-action="open-files" data-path="${escapeAttr(r.path)}">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"/></svg>
          Files
        </button>
        ${r.git_remote ? `
        <button class="detail-action-btn" data-action="open-github" data-url="${escapeAttr(r.git_remote.replace(/\.git$/, ''))}">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/></svg>
          GitHub
        </button>
        ` : ''}
      </div>
    </div>

    <div style="font-size: 11px; color: var(--text-dim); margin-top: 8px;">
      Path: ${escapeHtml(r.path)}<br>
      Scanned: ${r.scanned_at ? new Date(r.scanned_at).toLocaleString() : 'Unknown'}
    </div>
  `;
}

// ─── STATUS BAR ───────────────────────────────────────────────

function updateStatusBar() {
  const indicator = document.getElementById('statusBarIndicator');
  const text = document.getElementById('statusBarText');
  const count = document.getElementById('statusBarCount');

  if (allRepos.length > 0) {
    indicator.style.background = 'var(--success)';
    indicator.style.boxShadow = '0 0 6px var(--success)';
    text.textContent = 'Status: Ready';
    count.textContent = `${filteredRepos.length} of ${allRepos.length} repos`;
  } else {
    indicator.style.background = 'var(--status-offline)';
    indicator.style.boxShadow = 'none';
    text.textContent = 'Status: No data';
    count.textContent = '0 repos';
  }
}

// ─── EXPORT ───────────────────────────────────────────────────

async function exportInventory() {
  if (allRepos.length === 0) {
    alert('No data to export. Run a scan first.');
    return;
  }
  const result = await window.electronAPI.exportInventory(allRepos);
  if (result.success) {
    alert('Exported to: ' + result.path);
  }
}

// ─── MODALS ───────────────────────────────────────────────────

function openAboutModal() {
  document.getElementById('aboutOverlay').classList.add('active');
}

function closeAboutModal(event) {
  if (event && event.target !== event.currentTarget) return;
  document.getElementById('aboutOverlay').classList.remove('active');
}

function openSettingsModal() {
  document.getElementById('settingsOverlay').classList.add('active');
}

function closeSettingsModal(event) {
  if (event && event.target !== event.currentTarget) return;
  document.getElementById('settingsOverlay').classList.remove('active');
}

async function browseScanDir() {
  const result = await window.electronAPI.selectScanDir();
  if (result.success) {
    document.getElementById('settingsScanDir').value = result.path;
  }
}

// ─── UTILITIES ────────────────────────────────────────────────

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function escapeAttr(str) {
  if (!str) return '';
  // Proper HTML attribute encoding — handles all special chars safely
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatNumber(n) {
  if (!n) return '0';
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
  return n.toString();
}

function truncate(str, len) {
  if (!str) return '';
  return str.length > len ? str.slice(0, len) + '...' : str;
}

function getScoreColor(score) {
  if (score >= 80) return 'var(--tier-t1)';
  if (score >= 60) return 'var(--tier-t2)';
  if (score >= 40) return 'var(--tier-t3)';
  return 'var(--tier-t4)';
}
