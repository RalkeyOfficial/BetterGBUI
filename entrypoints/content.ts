import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { effectScope } from 'vue';
import { failedWithoutStorage, openOriginalAfterFailure, watchBar } from '../src/fallback';
import { openForm } from '../src/form/frame';
import { prepare } from '../src/form/picture';
import { sendPost } from '../src/form/send';
import { claim, dropUnfinished, filesKept, keepFile, keepUnfinished } from '../src/form/unfinished';
import type { Uploaded } from '../src/form/write';
import { hideOriginalBars, makeRoomForSections, waitForGameBananaPage } from '../src/framed';
import { decideMode, type View } from '../src/mode';
import { placeOfPage, SECTIONS } from '../src/nav/places';
import { ORIGIN } from '../src/origin';
import { listenToTabs } from '../src/queries/tabs';
import { replacePage } from '../src/replace';
import { cachedAccount, whoNow } from '../src/session';
import { account, refreshAccount, reloadAccount } from '../src/ui/account';
import { mountUi } from '../src/ui/mount';
import TopBar from '../src/ui/bar/TopBar.vue';
import { useUploads } from '../src/ui/form/useUploads';
import OriginalButton from '../src/ui/OriginalButton.vue';
import SettingsSide from '../src/ui/SettingsSide.vue';
import { startRouter, titleOf } from '../src/ui/views/router';
import ViewsApp from '../src/ui/views/ViewsApp.vue';

const { protocol, hostname } = new URL(ORIGIN);

export default defineContentScript({
  matches: [`${protocol}//${hostname}/*`],
  runAt: 'document_start',
  cssInjectionMode: 'ui',
  main(ctx) {
    if (document.contentType !== 'text/html') return;
    if (import.meta.env.MODE === 'test') {
      openFormsForTests();
      uploadForTests();
      sendForTests();
      keepForTests();
    }
    if (failedWithoutStorage()) return original(ctx, true);
    const mode = decideMode(new URL(location.href), sessionStorage);
    if (mode.kind !== 'original') listenToTabs(reloadAccount);
    if (mode.kind === 'replaced') return replaced(ctx, mode.view);
    if (mode.kind === 'framed') return framed(ctx);
    return original(ctx, mode.failed);
  },
});

/** Only in the test build, until a page of ours opens the form. The name of the event is the section, and the answer is left on the page. */
function openFormsForTests() {
  for (const slug of ['mods', 'requests']) {
    document.addEventListener(`bgbui:test-form-${slug}`, async () => {
      const answer = await openForm(slug, 19567, new AbortController().signal).catch((error) => ({ error: error.said ?? error.reason ?? String(error) }));
      document.documentElement.dataset.testForm = JSON.stringify(answer);
    });
  }
}

/** Only in the test build, until the steps Files and Pictures are there. Uploads what was chosen in a field of the page, and leaves on the page what came of each. */
function uploadForTests() {
  document.addEventListener('bgbui:test-upload', async () => {
    const { pictures, files } = await openForm('mods', 19567, new AbortController().signal);
    const { add, settle } = effectScope().run(() => useUploads(() => ({ pictures: pictures!, files: files! })))!;
    const chosen = [...document.querySelector<HTMLInputElement>('#test-upload')!.files!];
    const ends = chosen.map(async (file, i) => {
      const isPicture = file.type.startsWith('image/');
      const ready = isPicture ? await prepare(file, pictures!) : { file, note: '' };
      add(isPicture ? 'picture' : 'file', String(i), ready.file);
      const done = await settle([String(i)]);
      return { note: ready.note, given: Object.values(done.pictures.get(String(i)) ?? done.files.get(String(i))!) };
    });
    document.documentElement.dataset.testUpload = JSON.stringify(await Promise.all(ends.map((end) => end.catch((error) => ({ error: error.message })))));
  });
}

/** Only in the test build, until the button Post is there. Sends the values that stand on the page, and leaves the outcome there. A second event stops it. */
function sendForTests() {
  const control = new AbortController();
  document.addEventListener('bgbui:test-stop', () => control.abort());
  document.addEventListener('bgbui:test-send', async () => {
    const { account, values, uploads } = JSON.parse(document.documentElement.dataset.testSend!);
    const done = async () => ({ pictures: new Map(uploads.pictures), files: new Map(uploads.files) }) as Uploaded;
    const sent = await sendPost({ slug: 'mods', game: 19567, account, who: whoNow, values, done }, control.signal).catch(String);
    document.documentElement.dataset.testSent = JSON.stringify(sent);
  });
}

/** Only in the test build, until the form keeps what is filled in. Does what stands on the page with an unfinished post and the file chosen there, and leaves the outcome. */
function keepForTests() {
  let free: (() => void) | null = null;
  document.addEventListener('bgbui:test-keep', async () => {
    const { act, account, draft, post } = JSON.parse(document.documentElement.dataset.testKeep!);
    const acts: Record<string, () => unknown> = {
      post: () => keepUnfinished(account, draft, post),
      file: () => keepFile(account, draft, 'f1', document.querySelector<HTMLInputElement>('#test-upload')!.files![0]!),
      read: async () => Promise.all([...(await filesKept(account, draft))].map(async ([id, file]) => ({ id, name: file.name, type: file.type, bytes: [...new Uint8Array(await file.arrayBuffer())] }))),
      claim: async () => (free = await claim(draft)) !== null,
      free: () => free?.(),
      drop: () => dropUnfinished(account, draft),
    };
    const outcome = await Promise.resolve(acts[act]!()).catch((error) => ({ error: String(error) }));
    document.documentElement.dataset.testKept = JSON.stringify(outcome ?? null);
  });
}

async function replaced(ctx: ContentScriptContext, view: View) {
  replacePage(titleOf(view));
  startRouter(view);
  let settled = false;
  const onReady = () => {
    settled = true;
    clearTimeout(timer);
  };
  const onFailed = (error: unknown) => {
    console.error('BetterGBUI:', error);
    if (settled) return;
    onReady();
    openOriginalAfterFailure(account.value);
  };
  const timer = setTimeout(() => onFailed(new Error('no data in time')), 10_000);
  try {
    await mountUi(ctx, 'bgbui-view', ViewsApp, { onReady, onFailed }, onFailed);
    await mountUi(ctx, 'bgbui-bar', TopBar, {}, onFailed);
  } catch (error) {
    onFailed(error);
  }
}

async function framed(ctx: ContentScriptContext) {
  const undo = hideOriginalBars();
  if (!(await waitForGameBananaPage())) return undo();
  watchBar(() => document.querySelector('bgbui-bar')!.shadowRoot!.querySelector('.bar') !== null, undo);
  await mountUi(ctx, 'bgbui-bar', TopBar);
  await settingsSide(ctx);
}

/** On a page of the member's own account: our sections, or at least the way back to our view. */
async function settingsSide(ctx: ContentScriptContext) {
  if (!location.pathname.startsWith('/members/')) return;
  // The tab may still think of a guest who has just logged in.
  const id = cachedAccount()?.id ?? (await refreshAccount().catch(() => null))?.id ?? null;
  const item = placeOfPage(new URL(location.href), id);
  if (!item || item.place === 'bell' || item.place === 'menu') return;
  if (SECTIONS.some((key) => key === item.place)) makeRoomForSections();
  await mountUi(ctx, 'bgbui-side', SettingsSide, { item, memberId: id });
}

async function original(ctx: ContentScriptContext, failed: boolean) {
  if (await waitForGameBananaPage()) await mountUi(ctx, 'bgbui-original', OriginalButton, { failed });
}
