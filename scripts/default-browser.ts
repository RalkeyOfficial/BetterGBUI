import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const CHROMIUM = /chrom|helium|brave|vivaldi|edge|opera|thorium/i;
const FIREFOX = /firefox|librewolf|zen|waterfox|floorp/i;

/** The system's default browser on Linux, for `npm run dev`. Without an answer WXT looks for one itself. */
export function defaultBrowser(): { chrome?: string; firefox?: string } {
  if (process.platform !== 'linux') return {};
  try {
    const name = execFileSync('xdg-settings', ['get', 'default-web-browser'], { encoding: 'utf8' }).trim();
    const folders = [
      process.env.XDG_DATA_HOME || join(homedir(), '.local/share'),
      ...(process.env.XDG_DATA_DIRS || '/usr/local/share:/usr/share').split(':'),
    ];
    const file = folders.map((folder) => join(folder, 'applications', name)).find((path) => existsSync(path));
    const command = file && readFileSync(file, 'utf8').match(/^Exec="?([^"\s]+)/m)?.[1];
    // Flatpak and snap browsers need arguments that cannot be passed along.
    if (!command || /(^|\/)(flatpak|snap)$/.test(command)) return {};
    const binary = command.startsWith('/') ? command : execFileSync('which', [command], { encoding: 'utf8' }).trim();
    if (CHROMIUM.test(binary)) return { chrome: binary };
    return FIREFOX.test(binary) ? { firefox: binary } : {};
  } catch {
    return {};
  }
}
