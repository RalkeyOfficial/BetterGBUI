import type { Page } from '@playwright/test';
import type { Unfinished } from '../../src/form/unfinished';
import type { PostValues } from '../../src/form/values';
import { LEAST } from '../fixtures/filled.ts';
import { nameOf } from '../fixtures/forms.ts';
import { png } from '../fixtures/pictures.ts';
import { ME } from '../fixtures/posts.ts';
import type { FakeSite } from '../fixtures/server.ts';
import { expect, SITE } from './extension';

export const DRAFT = 'aaaaaaaa';
export type Kept = { at: number; sent: boolean; value: Unfinished };

const view = (page: Page) => page.locator('bgbui-view');
export const postButton = (page: Page) => view(page).getByRole('button', { name: 'Post', exact: true });
export const openDraft = (page: Page, step = 'check', game = 3) => page.goto(`/mods/add?gameid=${game}&draft=${DRAFT}#${step}`, { waitUntil: 'commit' });

/** Keeps a whole post with its files, as if someone stopped halfway. */
export async function keepPost(page: Page, values: Partial<PostValues> = {}, more: Partial<Unfinished> = {}, sentAt = 0): Promise<void> {
  await page.goto('/apps/123');
  const post: Unfinished = { model: 'Mod', game: { id: 3, name: 'Celeste', icon: '' }, step: 7, values: { ...LEAST, ...values }, skipped: [], missing: [], ...more };
  const bytes = { a: [...png(400, 100, () => [1, 2, 3, 255])], b: [...png(400, 100, () => [9, 8, 7, 255])], f: [1, 2, 3, 4, 5] };
  await page.evaluate(([post, bytes, me, place, sentAt]) => new Promise<void>((done) => {
    const asked = indexedDB.open('bgbui', 1);
    asked.onupgradeneeded = () => asked.result.createObjectStore('drafts');
    asked.onsuccess = () => {
      const work = asked.result.transaction('drafts', 'readwrite');
      const keep = (value: unknown, where: string, at = 0) => work.objectStore('drafts').put({ at: at || Math.floor(Date.now() / 1000), sent: at > 0, value }, [me, where]);
      keep(post, place, sentAt);
      for (const [id, all] of Object.entries(bytes)) keep(new File([new Uint8Array(all)], id === 'f' ? 'f.zip' : `${id}.png`, { type: id === 'f' ? '' : 'image/png' }), `${place}/${id}`);
      work.oncomplete = () => {
        asked.result.close();
        done();
      };
    };
  }), [post as object, bytes as Record<string, number[]>, ME, `New/${DRAFT}`, sentAt] as const);
}
/** What the browser keeps of every post, by the place of its draft. */
export const keptPosts = (page: Page) => page.evaluate(() => new Promise<Record<string, Kept>>((done) => {
  const asked = indexedDB.open('bgbui', 1);
  asked.onupgradeneeded = () => asked.result.createObjectStore('drafts');
  asked.onsuccess = () => {
    const store = asked.result.transaction('drafts').objectStore('drafts');
    const [all, names] = [store.getAll(), store.getAllKeys()];
    names.onsuccess = () => {
      asked.result.close();
      done(Object.fromEntries((names.result as [number, string][]).map(([, place], i) => [place, all.result[i]])));
    };
  };
}));
export const forgetPosts = (page: Page) => page.evaluate(() => new Promise<void>((done) => {
  const asked = indexedDB.deleteDatabase('bgbui');
  asked.onsuccess = asked.onerror = asked.onblocked = () => done();
}));

/** Goes to Check, and clicks Post. */
export async function press(page: Page): Promise<void> {
  await view(page).getByRole('list', { name: 'Steps' }).getByRole('button', { name: 'Check' }).click();
  await postButton(page).click();
}
export const isPosted = (page: Page) => expect(page).toHaveURL(new RegExp(`^${SITE}/mods/9\\d{5}$`), { timeout: 15_000 });
/** What GameBanana got for a part with the last post. */
export const sentFor = (server: FakeSite) => {
  const { entries } = server.posted.at(-1)!;
  return (id: string) => entries.flatMap(([name, value]): [string, string][] => (name.startsWith(nameOf(id)) ? [[name.slice(32), value]] : []));
};
/** Posts what is on screen, and then goes on with the same post as it was before that. */
export async function postAndGoOn(page: Page, server: FakeSite): Promise<ReturnType<typeof sentFor>> {
  const before = new URL(page.url());
  // What was typed last is kept a moment later.
  await expect.poll(async () => Object.keys(await keptPosts(page)).length).toBeGreaterThan(0);
  const use = (isBack: boolean) => page.evaluate(([isBack]) => new Promise<void>((done) => {
    const saved = window as unknown as { rows: [IDBValidKey, unknown][] };
    const asked = indexedDB.open('bgbui', 1);
    asked.onsuccess = () => {
      const work = asked.result.transaction('drafts', 'readwrite');
      const store = work.objectStore('drafts');
      if (isBack) for (const [key, value] of saved.rows) store.put(value, key);
      else {
        const [all, keys] = [store.getAll(), store.getAllKeys()];
        keys.onsuccess = () => (saved.rows = keys.result.map((key, i) => [key, all.result[i]]));
      }
      work.oncomplete = () => (asked.result.close(), done());
    };
  }), [isBack] as const);
  await page.waitForTimeout(50);
  await use(false);
  await press(page);
  await isPosted(page);
  const sent = sentFor(server);
  await use(true);
  await page.goto(before.pathname + before.search + before.hash, { waitUntil: 'commit' });
  await expect(view(page).getByRole('list', { name: 'Steps' })).toBeVisible();
  return sent;
}
