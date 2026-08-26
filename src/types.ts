export type RepoType =
  | 'nextjs'
  | 'vite'
  | 'cra'
  | 'vue-cli'
  | 'python-flask'
  | 'python-django'
  | 'static-html'
  | 'unknown';

export interface RepoInfo {
  name: string;
  path: string;
  type: RepoType;
  port: number;
  startCommand: string;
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
