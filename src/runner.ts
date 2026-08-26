import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import type { RepoInfo } from './types.js';

function waitForServer(port: number, timeout: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const start = Date.now();

    const check = () => {
      const req = http.get(`http://localhost:${port}`, (res) => {
        res.resume();
        resolve();
      });

      req.on('error', () => {
        if (Date.now() - start > timeout) {
          reject(new Error(`Server on port ${port} did not start within ${timeout}ms`));
          return;
        }
        setTimeout(check, 500);
      });

      req.end();
    };

    check();
  });
}

function installDeps(repoPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const hasNodeModules = fs.existsSync(
      path.join(repoPath, 'node_modules')
    );

    if (hasNodeModules) {
      resolve();
      return;
    }

    console.log('  Installing dependencies...');
    const install = spawn('npm', ['install'], {
      cwd: repoPath,
      stdio: 'ignore',
      shell: true,
    });

    install.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`npm install failed with code ${code}`));
    });

    install.on('error', reject);
  });
}

export async function startServer(
  repo: RepoInfo,
  timeout: number
): Promise<() => Promise<void>> {
  if (repo.type === 'unknown') {
    throw new Error(`Cannot start unknown repo type: ${repo.name}`);
  }

  if (repo.type !== 'static-html' && repo.type !== 'python-flask' && repo.type !== 'python-django') {
    try {
      await installDeps(repo.path);
    } catch (e) {
      throw new Error(`Failed to install deps for ${repo.name}: ${(e as Error).message}`);
    }
  }

  const child = spawn(repo.startCommand, {
    cwd: repo.path,
    stdio: 'ignore',
    shell: true,
    detached: true,
  });

  child.on('error', (err) => {
    console.error(`  Failed to start server for ${repo.name}: ${err.message}`);
  });

  try {
    await waitForServer(repo.port, timeout);
  } catch (e) {
    child.kill('SIGTERM');
    throw e;
  }

  return async () => {
    try {
      process.kill(-child.pid!, 'SIGTERM');
    } catch {
      child.kill('SIGTERM');
    }
  };
}
