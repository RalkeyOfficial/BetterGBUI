import { mkdtempSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Chooses these at once in a field for files, as `{ name: bytes }`, and waits with `until` before they are gone from the disk. */
export async function choose(field, files, until) {
  const folder = mkdtempSync(join(tmpdir(), 'bettergbui-'));
  const made = Object.keys(files).map((name) => join(folder, name));
  Object.values(files).forEach((bytes, i) => writeFileSync(made[i], bytes));
  try {
    await field.sendKeys(made.join('\n'));
    return await until();
  } finally {
    made.forEach((file) => unlinkSync(file));
    rmdirSync(folder);
  }
}

/** Forgets every unfinished post, which a test leaves behind for the next one. */
export const forget = (driver) =>
  driver.executeAsyncScript((done) => {
    const asked = indexedDB.deleteDatabase('bgbui');
    asked.onsuccess = asked.onerror = asked.onblocked = () => done();
  });
