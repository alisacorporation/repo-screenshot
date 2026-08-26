export type RepoType =
  | 'nextjs'
  | 'vite'
  | 'cra'
  | 'vue-cli'
  | 'codeigniter'
  | 'python-flask'
  | 'python-django'
  | 'static-html'
  | 'unknown';

export interface ServerConfig {
  command: string;
  port: number;
}

export interface RepoInfo {
  name: string;
  path: string;
  type: RepoType;
  servers: ServerConfig[];
  build?: ServerConfig;
  frontendPort: number;
  docker?: {
    composeFile: string;
    services: string[];
  };
}

export interface ScreenshotResult {
  repo: RepoInfo;
  screenshotPath: string;
  success: boolean;
  error?: string;
}

export interface CliOptions {
  dirs: string[];
  path?: string;
  output: string;
  width: number;
  height: number;
  timeout: number;
}
