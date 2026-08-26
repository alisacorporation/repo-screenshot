import fs from 'node:fs';
import path from 'node:path';
import type { RepoType, RepoInfo, ServerConfig } from './types.js';

export function detectRepoType(repoPath: string): RepoType {
  const hasSpark = fs.existsSync(path.join(repoPath, 'spark'));
  const composerPath = path.join(repoPath, 'composer.json');
  const hasComposer = fs.existsSync(composerPath);

  if (hasSpark && hasComposer) {
    const composer = JSON.parse(fs.readFileSync(composerPath, 'utf-8'));
    const deps = { ...composer.require, ...composer['require-dev'] };
    if (deps['codeigniter4/framework']) {
      return 'codeigniter';
    }
  }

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

function getCodeigniterServers(repoPath: string): { build?: ServerConfig; server: ServerConfig; docker?: { composeFile: string; services: string[] } } {
  const pkgPath = path.join(repoPath, 'package.json');
  const hasVite = fs.existsSync(pkgPath);
  const hasDockerCompose = fs.existsSync(path.join(repoPath, 'docker-compose.yml'));

  let build: ServerConfig | undefined;
  if (hasVite) {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
    const deps = { ...pkg.dependencies, ...pkg.devDependencies };
    if (deps['vite'] || pkg.scripts?.dev?.includes('vite')) {
      build = { command: 'npm run build', port: 0 };
    }
  }

  const docker = hasDockerCompose ? {
    composeFile: 'docker-compose.yml',
    services: ['nginx', 'php-fpm', 'mariadb', 'redis'],
  } : undefined;

  return {
    build,
    server: { command: 'php spark serve', port: 8080 },
    docker,
  };
}

export function getRepoInfo(repoPath: string): RepoInfo {
  const name = path.basename(repoPath);
  const type = detectRepoType(repoPath);

  if (type === 'codeigniter') {
    const { build, server, docker } = getCodeigniterServers(repoPath);
    return {
      name,
      path: repoPath,
      type,
      servers: [server],
      build,
      frontendPort: server.port,
      docker,
    };
  }

  const config: Record<Exclude<RepoType, 'codeigniter'>, ServerConfig> = {
    'nextjs': { port: 3000, command: 'npm run dev' },
    'vite': { port: 5173, command: 'npm run dev' },
    'cra': { port: 3000, command: 'npm start' },
    'vue-cli': { port: 8080, command: 'npm run serve' },
    'python-flask': { port: 5000, command: 'flask run --port 5000' },
    'python-django': { port: 8000, command: 'python manage.py runserver 8000' },
    'static-html': { port: 3000, command: 'npx serve -l 3000' },
    'unknown': { port: 3000, command: '' },
  };

  const server = config[type];

  return {
    name,
    path: repoPath,
    type,
    servers: [server],
    frontendPort: server.port,
  };
}
