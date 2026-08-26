import { spawn } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import type { RepoInfo, ServerConfig } from './types.js';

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

function installDeps(repoPath: string, isPhp: boolean): Promise<void> {
  return new Promise((resolve, reject) => {
    if (isPhp) {
      const hasVendor = fs.existsSync(path.join(repoPath, 'vendor'));
      if (hasVendor) {
        resolve();
        return;
      }

      console.log('  Installing PHP dependencies (composer)...');
      const install = spawn('composer', ['install'], {
        cwd: repoPath,
        stdio: 'ignore',
        shell: true,
      });

      install.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`composer install failed with code ${code}`));
      });

      install.on('error', reject);
      return;
    }

    const hasNodeModules = fs.existsSync(path.join(repoPath, 'node_modules'));
    if (hasNodeModules) {
      resolve();
      return;
    }

    console.log('  Installing Node.js dependencies...');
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

async function startSingleServer(
  config: ServerConfig,
  repoPath: string,
  timeout: number
): Promise<{ stop: () => Promise<void>; actualPort: number }> {
  const isPhp = config.command.includes('php spark');
  await installDeps(repoPath, isPhp);

  const portAvailable = await isPortAvailable(config.port);
  let actualPort = config.port;

  if (!portAvailable) {
    console.log(`    Port ${config.port} is in use, finding alternative...`);
    actualPort = await findAvailablePort(config.port + 1);
    console.log(`    Using port ${actualPort} instead`);
  }

  let startCmd = config.command;
  if (actualPort !== config.port) {
    if (startCmd.includes('php spark serve')) {
      startCmd = `php spark serve --port ${actualPort}`;
    } else if (startCmd.includes('npx serve')) {
      startCmd = `npx serve -l ${actualPort}`;
    }
  }

  const child = spawn(startCmd, {
    cwd: repoPath,
    stdio: 'ignore',
    shell: true,
    detached: true,
  });

  child.on('error', (err) => {
    console.error(`    Failed to start server: ${err.message}`);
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

function runBuildStep(config: ServerConfig, repoPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    console.log(`    Building: ${config.command}...`);
    const build = spawn(config.command, {
      cwd: repoPath,
      stdio: 'inherit',
      shell: true,
    });

    build.on('close', (code) => {
      if (code === 0) {
        console.log('    Build complete!');
        resolve();
      } else {
        reject(new Error(`Build failed with code ${code}`));
      }
    });

    build.on('error', reject);
  });
}

export async function startServer(
  repo: RepoInfo,
  timeout: number
): Promise<{ stop: () => Promise<void>; frontendPort: number }> {
  if (repo.type === 'unknown') {
    throw new Error(`Cannot start unknown repo type: ${repo.name}`);
  }

  if (repo.build) {
    await runBuildStep(repo.build, repo.path);
  }

  const runningServers: Array<() => Promise<void>> = [];
  let frontendPort = repo.frontendPort;

  for (const serverConfig of repo.servers) {
    try {
      console.log(`    Starting: ${serverConfig.command} (port ${serverConfig.port})...`);
      const result = await startSingleServer(serverConfig, repo.path, timeout);
      runningServers.push(result.stop);
      console.log(`    Started on port ${result.actualPort}`);
    } catch (e) {
      for (const stop of runningServers) {
        await stop();
      }
      throw e;
    }
  }

  const stop = async () => {
    for (const stopFn of runningServers) {
      await stopFn();
    }
  };

  return { stop, frontendPort };
}
