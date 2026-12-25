// Builds the site into dist/: copies each app in apps/ and generates the home page.
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const appsDir = join(root, 'apps');
const distDir = join(root, 'dist');
const publicDir = join(root, 'public');
const iconsDir = join(root, 'node_modules', 'lucide-static', 'icons');
const defaultIcon = 'box';
const defaultCategory = 'Misc';

// https://github.com/<owner>/<repo>, from the CI environment or the local git remote.
function repoUrl() {
  let slug = process.env.GITHUB_REPOSITORY;
  if (!slug) {
    try {
      const remote = execFileSync('git', ['remote', 'get-url', 'origin'], { cwd: root, encoding: 'utf8' }).trim();
      slug = remote.match(/github\.com[:/](.+?)(?:\.git)?$/)?.[1];
    } catch {}
  }
  return slug ? `https://github.com/${slug}` : null;
}
const repo = repoUrl();

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

async function readJson(path) {
  if (!existsSync(path)) return {};
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch (err) {
    console.warn(`warn: could not parse ${path}: ${err.message}`);
    return {};
  }
}

async function readIcon(name, app) {
  const file = join(iconsDir, `${name}.svg`);
  if (/^[a-z0-9-]+$/.test(name) && existsSync(file)) return readFile(file, 'utf8');
  console.warn(`warn: ${app}: unknown Lucide icon "${name}", using "${defaultIcon}"`);
  return readFile(join(iconsDir, `${defaultIcon}.svg`), 'utf8');
}

function htmlMeta(html) {
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1].trim();
  const tag = html.match(/<meta\s[^>]*name=["']description["'][^>]*>/i)?.[0];
  const description = tag?.match(/content=["']([^"']*)["']/i)?.[1].trim();
  return { title, description };
}

function externalUrl(manifest, name) {
  if (!manifest.url) return null;
  if (/^https?:\/\//i.test(manifest.url)) return manifest.url;
  console.warn(`warn: ${name}: "url" must start with http:// or https://, ignoring`);
  return null;
}

// Local apps link to their folder in the repo unless "code" is false or a custom URL.
// Aliases only get a code link when "code" is a URL.
function codeUrl(manifest, name, isAlias) {
  if (manifest.code === false) return null;
  if (typeof manifest.code === 'string') {
    if (/^https?:\/\//i.test(manifest.code)) return manifest.code;
    console.warn(`warn: ${name}: "code" must start with http:// or https://, ignoring`);
    return null;
  }
  return !isAlias && repo ? `${repo}/tree/main/apps/${encodeURIComponent(name)}` : null;
}

async function loadApp(name) {
  const dir = join(appsDir, name);
  const manifest = await readJson(join(dir, 'app.json'));
  const url = externalUrl(manifest, name);
  const indexFile = join(dir, 'index.html');
  const fromHtml = !url && existsSync(indexFile) ? htmlMeta(await readFile(indexFile, 'utf8')) : {};
  const svg = await readIcon(manifest.icon ?? defaultIcon, name);
  return {
    name,
    url,
    code: codeUrl(manifest, name, Boolean(url)),
    category: String(manifest.category || defaultCategory).trim(),
    title: manifest.title || fromHtml.title || name,
    description: manifest.description || fromHtml.description || '',
    icon: svg.replace(/<!--[\s\S]*?-->/g, '').replace(/\s(width|height|class)="[^"]*"/g, '').trim(),
  };
}

const codeIcon = (await readIcon('code', 'home page'))
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/\s(width|height|class)="[^"]*"/g, '')
  .trim();

function renderCard(a) {
  return `        <div class="card">
          <span class="icon">${a.icon}</span>
          <span class="text">
            <a class="open" href="${a.url ? escapeHtml(a.url) : `./${encodeURIComponent(a.name)}/`}"${a.url ? ' target="_blank" rel="noopener"' : ''}>${escapeHtml(a.title)}</a>
            ${a.description ? `<span class="desc">${escapeHtml(a.description)}</span>` : ''}
          </span>
          ${a.code ? `<a class="code" href="${escapeHtml(a.code)}" target="_blank" rel="noopener" title="View code" aria-label="View code for ${escapeHtml(a.title)}">${codeIcon}</a>` : ''}
        </div>`;
}

// Groups apps by category. Categories listed in categories.json come first, in that order,
// then any others alphabetically.
function groupByCategory(apps, order) {
  const groups = new Map();
  for (const a of apps) groups.set(a.category, [...(groups.get(a.category) ?? []), a]);
  const rank = (name) => (order.includes(name) ? order.indexOf(name) : order.length);
  return [...groups].sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b));
}

function renderIndex(apps, order) {
  const sections = groupByCategory(apps, order)
    .map(
      ([category, items]) => `    <section>
      <h2>${escapeHtml(category)}</h2>
      <nav class="grid">
${items.map(renderCard).join('\n')}
      </nav>
    </section>`,
    )
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Small Apps</title>
  <link rel="manifest" href="./manifest.webmanifest">
  <link rel="icon" href="./icon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="./apple-touch-icon.png">
  <meta name="theme-color" content="#121212" media="(prefers-color-scheme: dark)">
  <meta name="theme-color" content="#fafafa" media="(prefers-color-scheme: light)">
  <style>
    :root {
      --bg: #fafafa;
      --card: #fff;
      --text: #1a1a1a;
      --muted: #666;
      --border: #e2e2e2;
      --accent: #2563eb;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #121212;
        --card: #1c1c1c;
        --text: #f0f0f0;
        --muted: #a0a0a0;
        --border: #2e2e2e;
        --accent: #6ea0ff;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--text);
      font-family: system-ui, -apple-system, sans-serif;
      line-height: 1.4;
    }
    main { max-width: 60rem; margin: 0 auto; padding: 3rem 1rem; }
    h1 { margin: 0 0 2rem; font-size: 1.75rem; }
    section + section { margin-top: 2.5rem; }
    h2 { margin: 0 0 1rem; font-size: 1.125rem; color: var(--muted); font-weight: 600; }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
      gap: 1rem;
    }
    .card {
      position: relative;
      display: flex;
      gap: 0.875rem;
      align-items: flex-start;
      padding: 1rem;
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 0.75rem;
    }
    .card:hover, .card:focus-within { border-color: var(--accent); }
    .icon { color: var(--accent); flex: none; display: flex; }
    .icon svg { width: 1.75rem; height: 1.75rem; }
    .text { display: flex; flex-direction: column; gap: 0.25rem; min-width: 0; }
    .open { font-weight: 600; color: inherit; text-decoration: none; padding-right: 1.5rem; }
    .open::after { content: ''; position: absolute; inset: 0; border-radius: inherit; }
    .code {
      position: absolute;
      top: 0.75rem;
      right: 0.75rem;
      z-index: 1;
      display: flex;
      padding: 0.25rem;
      border-radius: 0.375rem;
      color: var(--muted);
    }
    .code:hover, .code:focus-visible { color: var(--accent); }
    .code svg { width: 1rem; height: 1rem; }
    .desc { color: var(--muted); font-size: 0.875rem; }
    .empty { color: var(--muted); }
  </style>
</head>
<body>
  <main>
    <h1>Small Apps</h1>
${apps.length ? sections : '    <p class="empty">No apps yet. Add a folder with an index.html to apps/.</p>'}
  </main>
  <script>
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
  </script>
</body>
</html>
`;
}

const categoriesFile = await readJson(join(root, 'categories.json'));
const categoryOrder = Array.isArray(categoriesFile) ? categoriesFile : [];

await rm(distDir, { recursive: true, force: true });
await mkdir(distDir, { recursive: true });

const entries = existsSync(appsDir) ? await readdir(appsDir, { withFileTypes: true }) : [];
const names = entries
  .filter((e) => e.isDirectory() && !/^[._]/.test(e.name))
  .map((e) => e.name)
  .sort();

const apps = [];
for (const name of names) {
  const app = existsSync(join(appsDir, name, 'app.json')) || existsSync(join(appsDir, name, 'index.html'))
    ? await loadApp(name)
    : null;
  // A folder is an app if it has an index.html, or an alias if its app.json has a valid url.
  if (!app || (!app.url && !existsSync(join(appsDir, name, 'index.html')))) continue;
  if (!app.url) await cp(join(appsDir, name), join(distDir, name), { recursive: true });
  apps.push(app);
}
apps.sort((a, b) => a.title.localeCompare(b.title));

await cp(publicDir, distDir, { recursive: true });
await writeFile(join(distDir, 'index.html'), renderIndex(apps, categoryOrder));
await writeFile(join(distDir, '.nojekyll'), '');

console.log(`Built ${apps.length} app(s): ${apps.map((a) => a.name).join(', ') || 'none'}`);
