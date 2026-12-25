# Small apps

A collection of small one-off apps. Pushing to `main` deploys them to GitHub Pages. The home page lists every app.

## Add an app

1. Create a folder in `apps/`, for example `apps/my-app/`.
2. Put an `index.html` in it, along with anything else the app needs.
3. Commit and push.

The app is served at `https://balzss.github.io/smapps/my-app/` and shows up on the home page.

Rules:

- Apps are static files. There is no per-app build step.
- Use relative paths for assets (`./app.js`, not `/app.js`). Apps are served from a subpath.
- A folder whose name starts with `_` or `.` is skipped. Use `_` to hide a work in progress.

## Optional `app.json`

Put an `app.json` next to the app's `index.html` to control how its card looks:

```json
{
  "title": "My App",
  "description": "One line about what it does.",
  "icon": "rocket"
}
```

- `title` falls back to the `<title>` in `index.html`, then the folder name.
- `description` falls back to `<meta name="description">`.
- `icon` is a [Lucide icon](https://lucide.dev/icons) name in kebab-case. It falls back to `box`, and an unknown name logs a build warning.
- `category` is the section the card appears under on the home page. It falls back to `Misc`.
- `code` sets the code link on the card. Apps in this repo link to their folder on GitHub by default. Set `"code": false` to hide the link, or a URL to point somewhere else. Linked apps only get a code link when `code` is a URL.

Section order comes from `categories.json`, a list of category names. Categories that aren't listed go after them, alphabetically.

## Link to an app hosted elsewhere

To list an app from another repo or domain, make a folder with only an `app.json` that has a `url`. No `index.html` is needed.

```json
{
  "title": "Other App",
  "description": "Lives in another repo.",
  "icon": "external-link",
  "url": "https://example.com/other-app/"
}
```

The card opens the URL in a new tab. The URL must start with `http://` or `https://`.

## Install the home page

The home page is an installable web app. Files in `public/` (manifest, icons, service worker) are copied to the site root. To change the icon, edit `public/icon.svg` and regenerate the PNGs with ImageMagick:

```sh
for s in 192 512; do magick -background none -density 384 public/icon.svg -resize ${s}x${s} -define png:color-type=2 public/icon-$s.png; done
magick -background none -density 384 public/icon.svg -resize 180x180 -define png:color-type=2 public/apple-touch-icon.png
```

## Develop

```sh
npm install
npm run build   # writes the site to dist/
npx serve dist  # preview it
```
