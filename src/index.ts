#!/usr/bin/env node

import { Command } from 'commander';
import fs from 'node:fs';
import path from 'node:path';
import chalk from 'chalk';
import { getRepoInfo } from './detector.js';
import { startServer } from './runner.js';
import { takeScreenshot } from './screenshot.js';
import type { CliOptions, ScreenshotResult } from './types.js';

const program = new Command();

program
  .name('repo-screenshot')
  .description('Detect repo types, start dev servers, and capture WebP screenshots')
  .version('1.0.0')
  .option('-d, --dirs <dirs...>', 'Directories to scan for repos', [])
  .option('-p, --path <path>', 'Single repo path to screenshot')
  .option('-o, --output <dir>', 'Output directory for screenshots', './screenshots')
  .option('-W, --width <number>', 'Viewport width', '1280')
  .option('-H, --height <number>', 'Viewport height', '720')
  .option('-t, --timeout <ms>', 'Server start timeout in ms', '30000')
  .parse();

const opts: CliOptions = {
  dirs: program.opts().dirs || [],
  path: program.opts().path,
  output: program.opts().output,
  width: parseInt(program.opts().width),
  height: parseInt(program.opts().height),
  timeout: parseInt(program.opts().timeout),
};

function findRepos(dirs: string[], singlePath?: string): string[] {
  if (singlePath) {
    if (!fs.existsSync(singlePath)) {
      console.error(chalk.red(`Path does not exist: ${singlePath}`));
      process.exit(1);
    }
    return [singlePath];
  }

  if (dirs.length === 0) {
    console.error(chalk.red('Please provide --dirs or --path'));
    process.exit(1);
  }

  const repos: string[] = [];

  for (const dir of dirs) {
    if (!fs.existsSync(dir)) {
      console.error(chalk.yellow(`Directory not found: ${dir}`));
      continue;
    }

    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory() && !entry.name.startsWith('.')) {
        repos.push(path.join(dir, entry.name));
      }
    }
  }

  return repos;
}

const TYPE_LABELS: Record<string, string> = {
  'nextjs': 'Next.js',
  'vite': 'Vite',
  'cra': 'React (CRA)',
  'vue-cli': 'Vue CLI',
  'codeigniter': 'CodeIgniter 4',
  'python-flask': 'Python Flask',
  'python-django': 'Python Django',
  'static-html': 'Static HTML',
  'unknown': 'Unknown',
};

const TYPE_COLORS: Record<string, typeof chalk.blue> = {
  'nextjs': chalk.black.bgWhite,
  'vite': chalk.yellow.bgYellow,
  'cra': chalk.cyan,
  'vue-cli': chalk.green,
  'codeigniter': chalk.magenta,
  'python-flask': chalk.blue,
  'python-django': chalk.magenta,
  'static-html': chalk.gray,
  'unknown': chalk.red,
};

async function main() {
  console.log(chalk.bold('\nRepo Screenshot Tool\n'));

  const repoPaths = findRepos(opts.dirs, opts.path);
  console.log(chalk.dim(`Found ${repoPaths.length} repositories\n`));

  const results: ScreenshotResult[] = [];

  for (const repoPath of repoPaths) {
    const repo = getRepoInfo(repoPath);
    const typeLabel = TYPE_LABELS[repo.type] || repo.type;
    const colorFn = TYPE_COLORS[repo.type] || chalk.white;

    console.log(chalk.bold(`${repo.name}`));
    console.log(`  Type: ${colorFn(typeLabel)}`);
    console.log(`  Path: ${chalk.dim(repo.path)}`);

    if (repo.type === 'unknown') {
      console.log(chalk.yellow('  Skipping: unknown repo type\n'));
      results.push({
        repo,
        screenshotPath: '',
        success: false,
        error: 'Unknown repo type',
      });
      continue;
    }

    let serverResult: { stop: () => Promise<void>; frontendPort: number } | null = null;

    try {
      const serverPorts = repo.servers.map(s => s.port).join(', ');
      console.log(`  Starting server(s) on port(s) ${serverPorts}...`);
      serverResult = await startServer(repo, opts.timeout);
      console.log(chalk.green(`  Server started on port ${serverResult.frontendPort}!`));

      console.log('  Taking screenshot...');
      const screenshotPath = await takeScreenshot(repo, serverResult.frontendPort, opts.output, opts.width, opts.height);
      console.log(chalk.green(`  Saved: ${screenshotPath}\n`));

      results.push({ repo, screenshotPath, success: true });
    } catch (e) {
      const errMsg = (e as Error).message;
      console.error(chalk.red(`  Error: ${errMsg}\n`));
      results.push({ repo, screenshotPath: '', success: false, error: errMsg });
    } finally {
      if (serverResult) {
        await serverResult.stop();
      }
    }
  }

  console.log(chalk.bold('\nSummary:'));
  const successful = results.filter(r => r.success).length;
  const failed = results.filter(r => !r.success).length;
  console.log(chalk.green(`  ${successful} succeeded`));
  if (failed > 0) {
    console.log(chalk.red(`  ${failed} failed`));
  }
  console.log('');
}

main().catch((e) => {
  console.error(chalk.red(`Fatal error: ${e.message}`));
  process.exit(1);
});
