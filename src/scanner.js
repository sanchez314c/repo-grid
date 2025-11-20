const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Directories/files to skip when counting LOC
const SKIP_DIRS = new Set([
  'node_modules', '.git', 'dist', 'build', 'out', '.next', '.nuxt',
  'venv', '.venv', 'env', '.env', '__pycache__', '.pytest_cache',
  '.tox', 'vendor', 'target', 'bin', 'obj', '.gradle', '.idea',
  '.vscode', 'coverage', '.nyc_output', '.cache', 'tmp', 'temp',
  '.parcel-cache', '.turbo', 'storybook-static', 'public/build',
  'miniconda3', 'conda', 'eggs', '*.egg-info',
]);

const SKIP_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.ico', '.svg', '.webp', '.bmp',
  '.mp3', '.mp4', '.wav', '.avi', '.mov', '.mkv', '.flac',
  '.woff', '.woff2', '.ttf', '.eot', '.otf',
  '.pdf', '.zip', '.tar', '.gz', '.rar', '.7z',
  '.lock', '.map',
  // NOTE: .min.js and .min.css are not valid path.extname() results (extname returns .js/.css)
  // Minified files are excluded by naming convention check in countLOC instead
  '.pyc', '.pyo', '.so', '.dylib', '.dll', '.exe', '.bin',
  '.db', '.sqlite', '.sqlite3',
]);

const CODE_EXTENSIONS = new Set([
  '.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs',
  '.py', '.pyw',
  '.html', '.htm', '.css', '.scss', '.sass', '.less',
  '.json', '.yaml', '.yml', '.toml', '.ini', '.cfg',
  '.go', '.rs', '.rb', '.php', '.java', '.kt', '.swift',
  '.c', '.cpp', '.h', '.hpp', '.cs',
  '.sh', '.bash', '.zsh', '.fish',
  '.sql', '.graphql', '.gql',
  '.md', '.mdx', '.txt', '.rst',
  '.vue', '.svelte', '.astro',
  '.r', '.R', '.jl', '.lua', '.perl', '.pl',
  '.dockerfile', '.tf', '.hcl',
  '.xml', '.plist',
]);

// Stack detection from package.json dependencies
const STACK_PATTERNS = {
  'electron': ['electron'],
  'react': ['react', 'react-dom', 'next', 'gatsby', 'create-react-app'],
  'vue': ['vue', 'nuxt', 'vuex', 'pinia'],
  'svelte': ['svelte', 'sveltekit', '@sveltejs/kit'],
  'angular': ['@angular/core', '@angular/cli'],
  'express': ['express', 'fastify', 'koa', 'hapi'],
  'node': [],  // detected by package.json existence
  'typescript': ['typescript'],
  'python': [],  // detected by .py files
  'go': [],  // detected by go.mod
  'rust': [],  // detected by Cargo.toml
  'docker': [],  // detected by Dockerfile
  'tailwind': ['tailwindcss'],
  'prisma': ['prisma', '@prisma/client'],
  'sqlite': ['better-sqlite3', 'sqlite3', 'sql.js'],
  'mongodb': ['mongoose', 'mongodb'],
  'postgresql': ['pg', 'knex', 'sequelize'],
  'redis': ['redis', 'ioredis'],
  'graphql': ['graphql', 'apollo-server', '@apollo/client'],
  'websocket': ['ws', 'socket.io'],
  'cesium': ['cesium', 'resium'],
  'd3': ['d3'],
  'three.js': ['three'],
  'opencv': ['opencv4nodejs', 'opencv-js'],
  'tensorflow': ['@tensorflow/tfjs', 'tensorflow'],
  'pytorch': [],  // detected by requirements.txt
  'ollama': ['ollama', 'ollama-js'],
  'anthropic': ['@anthropic-ai/sdk', 'anthropic'],
  'openai': ['openai'],
  'mcp': ['@modelcontextprotocol/sdk'],
  'vite': ['vite'],
  'webpack': ['webpack'],
  'esbuild': ['esbuild'],
};

// Category detection patterns
const CATEGORY_PATTERNS = [
  { category: 'Desktop App', indicators: ['electron', 'tauri', 'nwjs'] },
  { category: 'Web App', indicators: ['react', 'vue', 'svelte', 'angular', 'next', 'nuxt'] },
  { category: 'API/Backend', indicators: ['express', 'fastify', 'koa', 'flask', 'django', 'gin'] },
  { category: 'CLI Tool', indicators: ['commander', 'yargs', 'inquirer', 'chalk', 'argparse', 'click'] },
  { category: 'Library/SDK', indicators: ['@modelcontextprotocol', 'sdk', 'plugin'] },
  { category: 'AI/ML Pipeline', indicators: ['tensorflow', 'pytorch', 'transformers', 'langchain', 'anthropic', 'openai'] },
  { category: 'Mobile App', indicators: ['react-native', 'expo', 'capacitor', 'ionic'] },
  { category: 'Browser Extension', indicators: ['manifest.json', 'content_scripts', 'background'] },
  { category: 'DevOps/Infra', indicators: ['terraform', 'ansible', 'kubernetes', 'docker-compose'] },
];

// Domain detection
const DOMAIN_PATTERNS = [
  { domain: 'AI & LLM', keywords: ['ai', 'llm', 'ml', 'gpt', 'claude', 'ollama', 'model', 'neural', 'transformer', 'whisper', 'anthropic', 'openai', 'gemini'] },
  { domain: 'Security & OSINT', keywords: ['security', 'osint', 'pentest', 'vuln', 'crypto', 'hack', 'recon', 'intel', 'threat', 'forensic'] },
  { domain: 'Media & Creative', keywords: ['video', 'audio', 'image', 'music', 'media', 'photo', 'render', 'design', 'art', 'creative'] },
  { domain: 'Productivity', keywords: ['todo', 'notes', 'calendar', 'task', 'workflow', 'organize', 'manage'] },
  { domain: 'Data & Analytics', keywords: ['data', 'analytics', 'dashboard', 'chart', 'graph', 'monitor', 'metrics', 'visualization'] },
  { domain: 'DevTools', keywords: ['dev', 'tool', 'debug', 'lint', 'format', 'build', 'compile', 'test', 'git', 'ci', 'cd'] },
  { domain: 'Communication', keywords: ['chat', 'message', 'signal', 'slack', 'discord', 'email', 'voice', 'call'] },
  { domain: 'Finance', keywords: ['finance', 'trade', 'stock', 'crypto', 'payment', 'invoice', 'bank', 'wallet'] },
  { domain: 'Gaming', keywords: ['game', 'unity', 'godot', 'unreal', 'phaser', 'pixi'] },
  { domain: 'Education', keywords: ['learn', 'teach', 'course', 'tutorial', 'quiz', 'study'] },
];

/**
 * Scan a single repository directory
 */
async function scanRepo(repoPath, progressCallback) {
  const name = path.basename(repoPath);
  const result = {
    name,
    path: repoPath,
    display_name: name.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
    description: '',
    stack: [],
    category: 'Unknown',
    domain: 'General',

    // File presence
    has_readme: false,
    has_license: false,
    has_changelog: false,
    has_gitignore: false,
    has_git: false,
    has_tests: false,
    has_icons: false,
    has_screenshots: false,
    has_run_script: false,
    has_contributing: false,
    has_security: false,
    has_github_dir: false,
    has_docker: false,
    has_ci: false,
    has_env_example: false,
    has_package_json: false,
    has_requirements_txt: false,
    has_go_mod: false,
    has_cargo_toml: false,

    // Metrics
    loc: 0,
    file_count: 0,
    completeness_score: 0,
    tier: 'T4',

    // Git info
    git_branch: '',
    git_remote: '',
    git_last_commit: '',
    git_last_commit_date: '',
    git_uncommitted_changes: 0,
    git_total_commits: 0,

    // Package info
    version: '',
    dependencies_count: 0,
    dev_dependencies_count: 0,

    // Timestamps
    scanned_at: new Date().toISOString(),
  };

  try {
    // Check file/directory existence
    const entries = await fs.readdir(repoPath, { withFileTypes: true });
    const entryNames = entries.map(e => e.name.toLowerCase());
    const entryMap = new Map(entries.map(e => [e.name.toLowerCase(), e]));

    result.has_readme = entryNames.some(n => n.startsWith('readme'));
    result.has_license = entryNames.some(n => n.startsWith('license') || n.startsWith('licence'));
    result.has_changelog = entryNames.some(n => n.startsWith('changelog') || n === 'changes.md' || n === 'history.md');
    result.has_gitignore = entryNames.includes('.gitignore');
    result.has_git = entryNames.includes('.git');
    result.has_contributing = entryNames.some(n => n.startsWith('contributing'));
    result.has_security = entryNames.some(n => n.startsWith('security'));
    result.has_github_dir = entryNames.includes('.github');
    result.has_docker = entryNames.some(n => n === 'dockerfile' || n === 'docker-compose.yml' || n === 'docker-compose.yaml');
    result.has_package_json = entryNames.includes('package.json');
    result.has_requirements_txt = entryNames.some(n => n === 'requirements.txt' || n === 'setup.py' || n === 'pyproject.toml');
    result.has_go_mod = entryNames.includes('go.mod');
    result.has_cargo_toml = entryNames.includes('cargo.toml');
    result.has_env_example = entryNames.some(n => n === '.env.example' || n === '.env.sample' || n === '.env.template');
    result.has_run_script = entryNames.some(n =>
      n.startsWith('run-') || n === 'makefile' || n === 'justfile' ||
      n === 'start.sh' || n === 'run.sh' || n === 'launch.sh'
    );

    // Check for tests directory
    result.has_tests = entries.some(e =>
      e.isDirectory() && ['test', 'tests', '__tests__', 'spec', 'specs'].includes(e.name.toLowerCase())
    );

    // Check for icons
    result.has_icons = entries.some(e =>
      (e.isDirectory() && ['icons', 'images', 'assets'].includes(e.name.toLowerCase())) ||
      (e.isFile() && /\.(ico|icns|png)$/i.test(e.name) && /icon/i.test(e.name))
    );

    // Check for screenshots
    result.has_screenshots = entries.some(e =>
      (e.isDirectory() && ['screenshots', 'docs'].includes(e.name.toLowerCase())) ||
      (e.isFile() && /screenshot/i.test(e.name))
    );

    // Check for CI
    if (result.has_github_dir) {
      try {
        const ghEntries = await fs.readdir(path.join(repoPath, '.github'));
        result.has_ci = ghEntries.some(e => e.toLowerCase() === 'workflows');
      } catch { /* ignore */ }
    }

    // Parse package.json
    if (result.has_package_json) {
      try {
        const pkgRaw = await fs.readFile(path.join(repoPath, 'package.json'), 'utf-8');
        const pkg = JSON.parse(pkgRaw);
        result.display_name = pkg.name ? pkg.name.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') : result.display_name;
        result.description = pkg.description || '';
        result.version = pkg.version || '';

        const deps = { ...pkg.dependencies };
        const devDeps = { ...pkg.devDependencies };
        result.dependencies_count = Object.keys(deps).length;
        result.dev_dependencies_count = Object.keys(devDeps).length;

        const allDeps = { ...deps, ...devDeps };
        const depNames = Object.keys(allDeps).map(d => d.toLowerCase());

        // Detect stack from deps
        for (const [tech, packages] of Object.entries(STACK_PATTERNS)) {
          if (packages.some(p => depNames.some(d => d.includes(p)))) {
            if (!result.stack.includes(tech)) result.stack.push(tech);
          }
        }

        // Always add 'node' if package.json exists
        if (!result.stack.includes('node')) result.stack.push('node');

        // Category detection from deps
        for (const pat of CATEGORY_PATTERNS) {
          if (pat.indicators.some(ind => depNames.some(d => d.includes(ind)))) {
            result.category = pat.category;
            break;
          }
        }
      } catch { /* malformed package.json */ }
    }

    // Parse README for description if missing
    if (!result.description && result.has_readme) {
      try {
        const readmeFile = entries.find(e => e.name.toLowerCase().startsWith('readme'));
        if (readmeFile) {
          const readmeContent = await fs.readFile(path.join(repoPath, readmeFile.name), 'utf-8');
          // Get first non-heading, non-empty line
          const lines = readmeContent.split('\n').map(l => l.trim());
          for (const line of lines) {
            if (line && !line.startsWith('#') && !line.startsWith('!') && !line.startsWith('[') && line.length > 20) {
              result.description = line.slice(0, 200);
              break;
            }
          }
        }
      } catch { /* ignore */ }
    }

    // Detect stack from file extensions
    const fileExtensions = new Set();
    await collectExtensions(repoPath, fileExtensions, 0);

    if (fileExtensions.has('.py') && !result.stack.includes('python')) result.stack.push('python');
    if (fileExtensions.has('.go') && !result.stack.includes('go')) result.stack.push('go');
    if (fileExtensions.has('.rs') && !result.stack.includes('rust')) result.stack.push('rust');
    if (fileExtensions.has('.ts') && !result.stack.includes('typescript')) result.stack.push('typescript');
    if (fileExtensions.has('.vue') && !result.stack.includes('vue')) result.stack.push('vue');
    if (fileExtensions.has('.svelte') && !result.stack.includes('svelte')) result.stack.push('svelte');
    if (fileExtensions.has('.java') && !result.stack.includes('java')) result.stack.push('java');
    if (fileExtensions.has('.rb') && !result.stack.includes('ruby')) result.stack.push('ruby');
    if (fileExtensions.has('.swift') && !result.stack.includes('swift')) result.stack.push('swift');
    if (fileExtensions.has('.sh') && !result.stack.includes('bash')) result.stack.push('bash');

    // Go mod detection
    if (result.has_go_mod && !result.stack.includes('go')) result.stack.push('go');
    if (result.has_cargo_toml && !result.stack.includes('rust')) result.stack.push('rust');
    if (result.has_docker && !result.stack.includes('docker')) result.stack.push('docker');
    if (result.has_requirements_txt && !result.stack.includes('python')) result.stack.push('python');

    // Category fallback
    if (result.category === 'Unknown') {
      if (result.stack.includes('python') && !result.has_package_json) {
        if (result.stack.some(s => ['anthropic', 'openai', 'tensorflow', 'pytorch'].includes(s))) {
          result.category = 'AI/ML Pipeline';
        } else {
          result.category = 'CLI Tool';
        }
      } else if (result.has_go_mod) {
        result.category = 'CLI Tool';
      } else if (result.has_cargo_toml) {
        result.category = 'CLI Tool';
      }
    }

    // Domain detection
    const textForDomain = `${name} ${result.description} ${result.stack.join(' ')}`.toLowerCase();
    for (const pat of DOMAIN_PATTERNS) {
      const matchCount = pat.keywords.filter(kw => textForDomain.includes(kw)).length;
      if (matchCount >= 2) {
        result.domain = pat.domain;
        break;
      }
    }

    // LOC counting
    const locResult = await countLOC(repoPath);
    result.loc = locResult.lines;
    result.file_count = locResult.files;

    // Git info
    if (result.has_git) {
      try {
        result.git_branch = execSync('git rev-parse --abbrev-ref HEAD', { cwd: repoPath, timeout: 5000 }).toString().trim();
      } catch { result.git_branch = ''; }

      try {
        result.git_remote = execSync('git remote get-url origin', { cwd: repoPath, timeout: 5000 }).toString().trim();
      } catch { result.git_remote = ''; }

      try {
        result.git_last_commit = execSync('git log -1 --pretty=format:%s', { cwd: repoPath, timeout: 5000 }).toString().trim();
      } catch { result.git_last_commit = ''; }

      try {
        result.git_last_commit_date = execSync('git log -1 --pretty=format:%ci', { cwd: repoPath, timeout: 5000 }).toString().trim();
      } catch { result.git_last_commit_date = ''; }

      try {
        const status = execSync('git status --porcelain', { cwd: repoPath, timeout: 5000 }).toString().trim();
        result.git_uncommitted_changes = status ? status.split('\n').length : 0;
      } catch { result.git_uncommitted_changes = 0; }

      try {
        const count = execSync('git rev-list --count HEAD', { cwd: repoPath, timeout: 5000 }).toString().trim();
        result.git_total_commits = parseInt(count, 10) || 0;
      } catch { result.git_total_commits = 0; }
    }

    // Completeness scoring (17 criteria, weighted 0-100)
    result.completeness_score = calculateCompleteness(result);
    result.tier = deriveTier(result.completeness_score);

  } catch (err) {
    result.description = `Scan error: ${err.message}`;
  }

  return result;
}

/**
 * Collect file extensions recursively (max depth 4)
 */
async function collectExtensions(dir, extSet, depth) {
  if (depth > 4) return;
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name.toLowerCase()) && !entry.name.startsWith('.')) {
          await collectExtensions(path.join(dir, entry.name), extSet, depth + 1);
        }
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (ext) extSet.add(ext);
      }
    }
  } catch { /* permission denied etc */ }
}

/**
 * Count lines of code recursively
 */
async function countLOC(dir, depth = 0) {
  let lines = 0;
  let files = 0;

  if (depth > 6) return { lines, files };

  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const entryPath = path.join(dir, entry.name);
      const nameLower = entry.name.toLowerCase();

      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(nameLower) && !nameLower.startsWith('.')) {
          const sub = await countLOC(entryPath, depth + 1);
          lines += sub.lines;
          files += sub.files;
        }
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        // Skip minified files by name pattern (extname returns .js/.css for .min.js/.min.css)
        if (entry.name.endsWith('.min.js') || entry.name.endsWith('.min.css')) continue;
        if (CODE_EXTENSIONS.has(ext) && !SKIP_EXTENSIONS.has(ext)) {
          try {
            const stat = await fs.stat(entryPath);
            if (stat.size > 2 * 1024 * 1024) continue; // skip files > 2MB
            const content = await fs.readFile(entryPath, 'utf-8');
            lines += content.split('\n').length;
            files++;
          } catch { /* unreadable file */ }
        }
      }
    }
  } catch { /* permission denied */ }

  return { lines, files };
}

/**
 * Calculate completeness score (0-100) from 17 weighted criteria
 */
function calculateCompleteness(repo) {
  let score = 0;

  // Documentation (25 points)
  if (repo.has_readme) score += 10;
  if (repo.has_changelog) score += 5;
  if (repo.has_contributing) score += 3;
  if (repo.has_security) score += 2;
  if (repo.description && repo.description.length > 20) score += 5;

  // Project hygiene (25 points)
  if (repo.has_license) score += 5;
  if (repo.has_gitignore) score += 5;
  if (repo.has_git) score += 5;
  if (repo.has_env_example) score += 3;
  if (repo.has_run_script) score += 4;
  if (repo.has_docker) score += 3;

  // Code quality (25 points)
  if (repo.has_tests) score += 10;
  if (repo.has_ci) score += 8;
  if (repo.loc > 100) score += 4;
  if (repo.file_count > 3) score += 3;

  // Polish (25 points)
  if (repo.has_icons) score += 5;
  if (repo.has_screenshots) score += 5;
  if (repo.has_github_dir) score += 5;
  if (repo.version) score += 3;
  if (repo.git_total_commits > 5) score += 4;
  if (repo.git_remote) score += 3;

  return Math.min(100, score);
}

/**
 * Derive tier from score
 */
function deriveTier(score) {
  if (score >= 80) return 'T1';
  if (score >= 60) return 'T2';
  if (score >= 40) return 'T3';
  return 'T4';
}

/**
 * Scan all repos in a directory
 */
async function scanAllRepos(scanDir, progressCallback) {
  const results = [];

  let entries;
  try {
    entries = await fs.readdir(scanDir, { withFileTypes: true });
  } catch (err) {
    throw new Error(`Cannot read directory: ${scanDir} — ${err.message}`);
  }

  // Filter to only directories (skip files and special dirs)
  const repoDirs = entries.filter(e =>
    e.isDirectory() &&
    !e.name.startsWith('.') &&
    !['node_modules', 'archive', 'backups', 'temp', 'tmp'].includes(e.name.toLowerCase())
  );

  const total = repoDirs.length;

  for (let i = 0; i < repoDirs.length; i++) {
    const entry = repoDirs[i];
    const repoPath = path.join(scanDir, entry.name);

    if (progressCallback) {
      progressCallback({
        current: i + 1,
        total,
        name: entry.name,
        percentage: Math.round(((i + 1) / total) * 100),
      });
    }

    try {
      const repoData = await scanRepo(repoPath);
      results.push(repoData);
    } catch (err) {
      results.push({
        name: entry.name,
        path: repoPath,
        display_name: entry.name,
        description: `Scan failed: ${err.message}`,
        stack: [],
        category: 'Unknown',
        domain: 'General',
        completeness_score: 0,
        tier: 'T4',
        loc: 0,
        file_count: 0,
        // Ensure all boolean fields are present to prevent renderer undefined access
        has_readme: false,
        has_license: false,
        has_changelog: false,
        has_gitignore: false,
        has_git: false,
        has_tests: false,
        has_icons: false,
        has_screenshots: false,
        has_run_script: false,
        has_contributing: false,
        has_security: false,
        has_github_dir: false,
        has_docker: false,
        has_ci: false,
        has_env_example: false,
        has_package_json: false,
        has_requirements_txt: false,
        has_go_mod: false,
        has_cargo_toml: false,
        git_branch: '',
        git_remote: '',
        git_last_commit: '',
        git_last_commit_date: '',
        git_uncommitted_changes: 0,
        git_total_commits: 0,
        version: '',
        dependencies_count: 0,
        dev_dependencies_count: 0,
        scanned_at: new Date().toISOString(),
      });
    }
  }

  // Sort by completeness score descending
  results.sort((a, b) => b.completeness_score - a.completeness_score);

  return results;
}

module.exports = { scanRepo, scanAllRepos, calculateCompleteness, deriveTier };
