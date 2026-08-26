import fs from 'node:fs';
import path from 'node:path';
import type { RepoType, RepoInfo } from './types.js';

export function detectRepoType(repoPath: string): RepoType {
  const pkgPath = path.join(repoPath, 'package.json');
  const hasPackageJson = fs.existsSync(pkgPath);

  if (hasPackageJson) {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    const scripts = pkg.scripts || {};

    if (deps['next'] || scripts['dev']?.includes('next')) {
      return 'nextjs';
    }

    if (deps['vite'] || scripts['dev']?.includes('vite')) {
      return 'vite';
    }

    if (deps['react-scripts']) {
      return 'cra';
    }

    if (deps['@vue/cli-service'] || deps['vue'] && scripts['serve']) {
      return 'vue-cli';
    }
  }

  const reqPath = path.join(repoPath, 'requirements.txt');
  const pyprojectPath = path.join(repoPath, 'pyproject.toml');
  const hasPython = fs.existsSync(reqPath) || fs.existsSync(pyprojectPath);

  if (hasPython) {
    const pyFiles = fs.readdirSync(repoPath).filter(f => f.endsWith('.py'));
    const hasDjango = pyFiles.some(f => {
      const content = fs.readFileSync(path.join(repoPath, f), 'utf-8');
      return content.includes('django') || content.includes('DJANGO');
    });

    return hasDjango ? 'python-django' : 'python-flask';
  }

  if (fs.existsSync(path.join(repoPath, 'index.html'))) {
    return 'static-html';
  }

  return 'unknown';
}

export function getRepoInfo(repoPath: string): RepoInfo {
  const name = path.basename(repoPath);
  const type = detectRepoType(repoPath);

  const config: Record<RepoType, { port: number; startCommand: string }> = {
    'nextjs': { port: 3000, startCommand: 'npm run dev' },
    'vite': { port: 5173, startCommand: 'npm run dev' },
    'cra': { port: 3000, startCommand: 'npm start' },
    'vue-cli': { port: 8080, startCommand: 'npm run serve' },
    'python-flask': { port: 5000, startCommand: 'flask run --port 5000' },
    'python-django': { port: 8000, startCommand: 'python manage.py runserver 8000' },
    'static-html': { port: 3000, startCommand: 'npx serve -l 3000' },
    'unknown': { port: 3000, startCommand: '' },
  };

  const { port, startCommand } = config[type];

  return { name, path: repoPath, type, port, startCommand };
}
