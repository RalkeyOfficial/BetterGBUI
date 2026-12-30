// A browser on the real GameBanana with our normal build in it. The guard blocks everything that would change something.
import { chromium } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import guard from '../.claude/browser-guard.ts';

export const SITE = 'https://gamebanana.com';
export const root = join(import.meta.dirname, '..');
const extension = join(root, '.output/chrome-mv3');

// The login belongs to the browser of .mcp.json. A newer version would upgrade the profile and lock that one out.
const profileBrowser = join(homedir(), '.cache/ms-playwright/chromium-1259/chrome-linux64/chrome');

export async function liveBrowser(withAccount) {
  const profile = withAccount ? join(root, '.browser/profile') : mkdtempSync(join(tmpdir(), 'bettergbui-live-'));
  const context = await chromium.launchPersistentContext(profile, {
    ...(withAccount ? { executablePath: profileBrowser } : { channel: 'chromium' }),
    viewport: { width: 1440, height: 900 },
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  const newPage = async () => {
    const page = await context.newPage();
    await guard({ page });
    return page;
  };
  return { context, newPage };
}
