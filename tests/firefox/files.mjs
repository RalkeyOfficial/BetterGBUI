import { mkdtempSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { nameOf } from '../fixtures/forms.ts';
import { png } from '../fixtures/pictures.ts';
import { ME } from '../fixtures/posts.ts';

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

/** Goes to Check, and clicks on Post. */
export async function press(ff) {
  await (await ff.inShadow('bgbui-view', '.add-steps li:last-child button')).click();
  await (await ff.inShadow('bgbui-view', '.add-post:not([aria-disabled])')).click();
}
/** Posts what is on screen, waits for the new post, and gives what GameBanana got for a part. */
export async function post(ff, site) {
  await press(ff);
  await ff.driver.wait(async () => /\/mods\/9\d{5}$/.test(await ff.driver.getCurrentUrl()), 15_000, 'the new post did not open');
  const { entries } = site.posted.at(-1);
  return (id) => entries.flatMap(([name, value]) => (name.startsWith(nameOf(id)) ? [[name.slice(nameOf(id).length), value]] : []));
}

/** Keeps a post with everything that is needed, as if someone stopped halfway. */
export async function begin(ff, values) {
  await ff.open('/games');
  const post = { model: 'Mod', game: { id: 3, name: 'Celeste', icon: '' }, step: 0, values, skipped: [], missing: [] };
  const files = { a: [...png(400, 100, () => [1, 2, 3, 255])], b: [...png(400, 100, () => [9, 8, 7, 255])], f: [1, 2, 3] };
  await ff.driver.executeAsyncScript((value, files, me, done) => {
    const asked = indexedDB.open('bgbui', 1);
    asked.onupgradeneeded = () => asked.result.createObjectStore('drafts');
    asked.onsuccess = () => {
      const work = asked.result.transaction('drafts', 'readwrite');
      const keep = (one, place) => work.objectStore('drafts').put({ at: Math.floor(Date.now() / 1000), sent: false, value: one }, [me, place]);
      keep(value, 'New/aaaaaaaa');
      for (const [id, bytes] of Object.entries(files)) keep(new File([new Uint8Array(bytes)], id === 'f' ? 'f.zip' : `${id}.png`, { type: id === 'f' ? '' : 'image/png' }), `New/aaaaaaaa/${id}`);
      work.oncomplete = () => (asked.result.close(), done());
    };
  }, post, files, ME);
}

/** Forgets every unfinished post, which a test leaves behind for the next one. */
export const forget = (driver) =>
  driver.executeAsyncScript((done) => {
    const asked = indexedDB.deleteDatabase('bgbui');
    asked.onsuccess = asked.onerror = asked.onblocked = () => done();
  });
