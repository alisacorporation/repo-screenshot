import { spawn } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import type { RepoInfo } from './types.js';

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const server = net.createServer();

    server.listen(port, '127.0.0.1');

    server.on('listening', () => {
      server.close();
      resolve(true);
    });

    server.on('error', () => {
      resolve(false);
    });
  });
}

async function findAvailablePort(startPort: number): Promise<number> {
  for (let port = startPort; port < startPort + 100; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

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
): Promise<{ stop: () => Promise<void>; actualPort: number }> {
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

  const portAvailable = await isPortAvailable(repo.port);
  let actualPort = repo.port;

  if (!portAvailable) {
    console.log(`  Port ${repo.port} is in use, finding alternative...`);
    actualPort = await findAvailablePort(repo.port + 1);
    console.log(`  Using port ${actualPort} instead`);
  }

  const startCmd = repo.startCommand.includes('--port')
    ? repo.startCommand.replace(/--port \d+/, `--port ${actualPort}`)
    : repo.type === 'python-django'
      ? `python manage.py runserver ${actualPort}`
      : repo.type === 'static-html'
        ? `npx serve -l ${actualPort}`
        : repo.startCommand;

  const child = spawn(startCmd, {
    cwd: repo.path,
    stdio: 'ignore',
    shell: true,
    detached: true,
  });

  child.on('error', (err) => {
    console.error(`  Failed to start server for ${repo.name}: ${err.message}`);
  });

  try {
    await waitForServer(actualPort, timeout);
  } catch (e) {
    child.kill('SIGTERM');
    throw e;
  }

  const stop = async () => {
    try {
      process.kill(-child.pid!, 'SIGTERM');
    } catch {
      child.kill('SIGTERM');
    }
  };

  return { stop, actualPort };
}
