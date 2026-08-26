# AGENTS.md

## Project

Single-package TypeScript CLI tool. Uses Puppeteer to detect repo types, start dev servers, and capture WebP screenshots.

## Commands

```bash
npx tsx src/index.ts --dirs ~/projects ~/work   # scan directories
npx tsx src/index.ts --path ~/projects/my-app   # single repo
npm run build                                    # tsc compile to dist/
```

No tests, no linter, no formatter configured.

## Architecture

- `src/index.ts` — CLI entry (commander), orchestration loop
- `src/detector.ts` — detects repo type from package.json / requirements.txt / index.html
- `src/runner.ts` — spawns dev server, waits for port, kills after screenshot
- `src/screenshot.ts` — Puppeteer headless capture (WebP)
- `src/types.ts` — shared types

Detection order: Next.js → Vite → CRA → Vue CLI → Python (Flask/Django) → Static HTML → unknown.

## Conventions

- ESM (`"type": "module"` in package.json)
- Target ES2022, module resolution: bundler
- Imports use `.js` extensions (required for ESM + bundler resolution)
