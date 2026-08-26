# repo-screenshot

CLI tool that automatically detects repository types, starts dev servers, and captures WebP screenshots of your projects. Perfect for maintaining a visual catalog of your growing collection of repos.

## Features

- **Auto-detection** — Identifies Next.js, Vite, React (CRA), Vue CLI, CodeIgniter 4 (PHP), Python Flask/Django, and static HTML projects
- **Dev server management** — Automatically starts the dev server, waits for it to be ready, and kills it after capture
- **CodeIgniter 4 support** — Builds Vite assets, then starts `php spark serve` for CI4+Vue+Inertia apps
- **WebP screenshots** — Optimized screenshots with 80% quality
- **Batch processing** — Scan entire directories or process single repos
- **Customizable** — Configurable viewport size, output directory, and timeout

## Installation

```bash
npm install -g repo-screenshot
```

Or run directly with npx:

```bash
npx repo-screenshot --help
```

## Usage

### Scan directories for repos

```bash
repo-screenshot --dirs ~/projects ~/work
```

This scans all subdirectories in `~/projects` and `~/work`, detects each repo type, starts the dev server, takes a screenshot, and saves it to `./screenshots/`.

### Screenshot a single repo

```bash
repo-screenshot --path ~/projects/my-next-app
```

### Custom output directory

```bash
repo-screenshot --dirs ~/projects --output ./my-screenshots
```

### Custom viewport size

```bash
repo-screenshot --dirs ~/projects --width 1920 --height 1080
```

### Increase timeout for slow servers

```bash
repo-screenshot --dirs ~/projects --timeout 60000
```

## CLI Options

| Option | Description | Default |
|--------|-------------|---------|
| `-d, --dirs <dirs...>` | Directories to scan for repos | — |
| `-p, --path <path>` | Single repo path to screenshot | — |
| `-o, --output <dir>` | Output directory for screenshots | `./screenshots` |
| `-W, --width <number>` | Viewport width in pixels | `1280` |
| `-H, --height <number>` | Viewport height in pixels | `720` |
| `-t, --timeout <ms>` | Server start timeout in ms | `30000` |
| `-V, --version` | Output the version number | — |
| `-h, --help` | Display help for command | — |

## Detected Repo Types

| Type | Detection | Default Port | Start Command |
|------|-----------|--------------|---------------|
| Next.js | `next` dependency or `next dev` script | 3000 | `npm run dev` |
| Vite | `vite` dependency or `vite` in scripts | 5173 | `npm run dev` |
| React (CRA) | `react-scripts` dependency | 3000 | `npm start` |
| Vue CLI | `@vue/cli-service` dependency | 8080 | `npm run serve` |
| CodeIgniter 4 | `spark` file + `codeigniter4/framework` in composer.json | 8080 | `npm run build` → `php spark serve` |
| Python Flask | `requirements.txt` or `pyproject.toml` | 5000 | `flask run --port 5000` |
| Python Django | Python project with Django imports | 8000 | `python manage.py runserver 8000` |
| Static HTML | `index.html` present | 3000 | `npx serve -l 3000` |

## Output

Screenshots are saved as WebP files with the naming pattern:

```
<screenshot-output>/<repo-name>_<timestamp>.webp
```

Example:
```
screenshots/my-next-app_2026-08-26T17-24-54-545Z.webp
```

## Example Session

```bash
$ repo-screenshot --dirs ~/projects

Repo Screenshot Tool

Found 3 repositories

my-next-app
  Type: Next.js
  Path: /home/user/projects/my-next-app
  Starting server on port 3000...
  Server started!
  Taking screenshot...
  Saved: ./screenshots/my-next-app_2026-08-26T17-24-54-545Z.webp

vite-dashboard
  Type: Vite
  Path: /home/user/projects/vite-dashboard
  Starting server on port 5173...
  Installing dependencies...
  Server started!
  Taking screenshot...
  Saved: ./screenshots/vite-dashboard_2026-08-26T17-25-12-321Z.webp

legacy-site
  Type: Static HTML
  Path: /home/user/projects/legacy-site
  Starting server on port 3000...
  Server started!
  Taking screenshot...
  Saved: ./screenshots/legacy-site_2026-08-26T17-25-18-987Z.webp

Summary:
  3 succeeded
  0 failed
```

## Requirements

- Node.js 18+
- Chrome/Chromium (installed automatically via Puppeteer)

## License

MIT
