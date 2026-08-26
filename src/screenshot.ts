import puppeteer from 'puppeteer';
import path from 'node:path';
import fs from 'node:fs';
import type { RepoInfo } from './types.js';

export async function takeScreenshot(
  repo: RepoInfo,
  port: number,
  outputDir: string,
  width: number,
  height: number
): Promise<string> {
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width, height });

    await page.goto(`http://localhost:${port}`, {
      waitUntil: 'networkidle0',
      timeout: 30000,
    });

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `${repo.name}_${timestamp}.webp`;
    const filepath = path.join(outputDir, filename);

    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    await page.screenshot({
      path: filepath,
      type: 'webp',
      quality: 80,
    });

    return filepath;
  } finally {
    await browser.close();
  }
}
