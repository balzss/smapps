// Builds the site into dist/: copies each app in apps/ and generates the home page.
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const appsDir = join(root, 'apps');
const distDir = join(root, 'dist');
const iconsDir = join(root, 'node_modules', 'lucide-static', 'icons');
const defaultIcon = 'box';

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
    title: manifest.title || fromHtml.title || name,
    description: manifest.description || fromHtml.description || '',
    icon: svg.replace(/<!--[\s\S]*?-->/g, '').replace(/\s(width|height|class)="[^"]*"/g, '').trim(),
  };
}

function renderIndex(apps) {
  const cards = apps
    .map(
      (a) => `      <a class="card" href="${a.url ? escapeHtml(a.url) : `./${encodeURIComponent(a.name)}/`}"${a.url ? ' target="_blank" rel="noopener"' : ''}>
        <span class="icon">${a.icon}</span>
        <span class="text">
          <span class="title">${escapeHtml(a.title)}</span>
          ${a.description ? `<span class="desc">${escapeHtml(a.description)}</span>` : ''}
        </span>
      </a>`,
    )
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Small Apps</title>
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
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(16rem, 1fr));
      gap: 1rem;
    }
    .card {
      display: flex;
      gap: 0.875rem;
      align-items: flex-start;
      padding: 1rem;
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 0.75rem;
      color: inherit;
      text-decoration: none;
    }
    .card:hover, .card:focus-visible { border-color: var(--accent); }
    .icon { color: var(--accent); flex: none; display: flex; }
    .icon svg { width: 1.75rem; height: 1.75rem; }
    .text { display: flex; flex-direction: column; gap: 0.25rem; min-width: 0; }
    .title { font-weight: 600; }
    .desc { color: var(--muted); font-size: 0.875rem; }
    .empty { color: var(--muted); }
  </style>
</head>
<body>
  <main>
    <h1>Small Apps</h1>
${apps.length ? `    <nav class="grid">\n${cards}\n    </nav>` : '    <p class="empty">No apps yet. Add a folder with an index.html to apps/.</p>'}
  </main>
</body>
</html>
`;
}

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

await writeFile(join(distDir, 'index.html'), renderIndex(apps));
await writeFile(join(distDir, '.nojekyll'), '');

console.log(`Built ${apps.length} app(s): ${apps.map((a) => a.name).join(', ') || 'none'}`);
