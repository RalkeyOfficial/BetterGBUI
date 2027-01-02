import { mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'wxt';
import { defaultBrowser } from './scripts/default-browser';

const { protocol, hostname } = new URL(process.env.WXT_ORIGIN ?? 'https://gamebanana.com');

// Kept between runs of `npm run dev`, so a login on GameBanana stays.
const chromiumProfile = resolve('.wxt/chrome-data');
const firefoxProfile = resolve('.wxt/firefox-data');

export default defineConfig({
  modules: ['@wxt-dev/module-vue'],
  hooks: {
    'server:started': () => {
      mkdirSync(firefoxProfile, { recursive: true });
      // Chromium would otherwise start the background script of the previous run.
      rmSync(resolve(chromiumProfile, 'Default/Service Worker'), { recursive: true, force: true });
    },
  },
  webExt: {
    binaries: defaultBrowser(),
    startUrls: ['https://gamebanana.com/'],
    chromiumProfile,
    firefoxProfile,
    keepProfileChanges: true,
    // Open only GameBanana, not the tabs of the last run. 5 is the new tab page.
    chromiumPref: { session: { restore_on_startup: 5 } },
    // Stopping dev closes the browser, which would otherwise look like a crash.
    chromiumArgs: ['--hide-crash-restore-bubble'],
  },
  manifest: ({ browser }) => ({
    name: 'BetterGBUI',
    description: 'GameBanana, if it were modern',
    // The styles of members are on GameBanana's file servers, which only an extension may read.
    host_permissions: [`${protocol}//*.${hostname}/*`],
    web_accessible_resources: [{ resources: ['fonts/*', 'licenses/*'], matches: [`${protocol}//${hostname}/*`] }],
    // `AbortSignal.any` needs these versions. Without it, no request works.
    ...(browser === 'firefox'
      ? {
          browser_specific_settings: {
            gecko: { id: 'bettergbui@bettergbui.local', strict_min_version: '124.0', data_collection_permissions: { required: ['none'] } },
          },
        }
      : { minimum_chrome_version: '116' }),
  }),
});
