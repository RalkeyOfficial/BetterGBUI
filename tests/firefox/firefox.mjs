import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Builder, until } from 'selenium-webdriver';
import firefox from 'selenium-webdriver/firefox.js';
import { SITE } from '../fixtures/server.ts';

const BUILD = join(import.meta.dirname, '../../.output/firefox-mv2-test');

export async function startFirefox() {
  const file = join(mkdtempSync(join(tmpdir(), 'bettergbui-')), 'extension.xpi');
  execFileSync('python3', ['-I', '-m', 'zipfile', '-c', file, 'manifest.json', 'background.js', 'content-scripts', 'fonts', 'licenses'], { cwd: BUILD });
  const options = new firefox.Options().addArguments('-headless', '--width=1440', '--height=900');
  // A page we replace never fires its load event in Firefox, so nothing may wait for that.
  options.setPageLoadStrategy('none');
  const driver = await new Builder().forBrowser('firefox').setFirefoxOptions(options).build();
  await driver.installAddon(file, true);

  const inShadow = (host, selector) =>
    driver.wait(
      () => driver.executeScript((h, s) => document.querySelector(h)?.shadowRoot?.querySelector(s) ?? null, host, selector),
      5000,
      `${host} ${selector} did not appear`,
    );

  return {
    driver,
    inShadow,
    async open(path) {
      await driver.executeScript(() => (document.documentElement.dataset.old = '1'));
      await driver.get(SITE + path);
      await driver.wait(
        () => driver.executeScript(() => !document.documentElement.dataset.old && document.readyState === 'complete').catch(() => false),
        5000,
        `${path} did not open`,
      );
    },
    visible: async (selector) => (await driver.wait(until.elementLocated({ css: selector }), 5000)).isDisplayed(),
    count: async (selector) => (await driver.findElements({ css: selector })).length,
  };
}
