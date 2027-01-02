import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { failedWithoutStorage, openOriginalAfterFailure, watchBar } from '../src/fallback';
import { sendPost } from '../src/form/send';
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
    if (import.meta.env.MODE === 'test') sendForTests();
    if (failedWithoutStorage()) return original(ctx, true);
    const mode = decideMode(new URL(location.href), sessionStorage);
    if (mode.kind !== 'original') listenToTabs(reloadAccount);
    if (mode.kind === 'replaced') return replaced(ctx, mode.view);
    if (mode.kind === 'framed') return framed(ctx);
    return original(ctx, mode.failed);
  },
});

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
