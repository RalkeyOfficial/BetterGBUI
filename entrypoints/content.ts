import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { hideOriginalBars, waitForGameBananaPage } from '../src/framed';
import { decideMode, type View } from '../src/mode';
import { ORIGIN } from '../src/origin';
import { replacePage } from '../src/replace';
import { mountUi } from '../src/ui/mount';
import TopBar from '../src/ui/bar/TopBar.vue';
import OriginalButton from '../src/ui/OriginalButton.vue';
import { startRouter, titleOf } from '../src/ui/views/router';
import ViewsApp from '../src/ui/views/ViewsApp.vue';

const { protocol, hostname } = new URL(ORIGIN);

export default defineContentScript({
  matches: [`${protocol}//${hostname}/*`],
  runAt: 'document_start',
  cssInjectionMode: 'ui',
  main(ctx) {
    if (document.contentType !== 'text/html') return;
    const mode = decideMode(new URL(location.href), sessionStorage);
    if (mode.kind === 'replaced') return replaced(ctx, mode.view);
    if (mode.kind === 'framed') return framed(ctx);
    return original(ctx, mode.failed);
  },
});

async function replaced(ctx: ContentScriptContext, view: View) {
  replacePage(titleOf(view));
  startRouter(view);
  await mountUi(ctx, 'bgbui-view', ViewsApp);
  await mountUi(ctx, 'bgbui-bar', TopBar);
}

async function framed(ctx: ContentScriptContext) {
  const undo = hideOriginalBars();
  if (!(await waitForGameBananaPage())) return undo();
  await mountUi(ctx, 'bgbui-bar', TopBar);
}

async function original(ctx: ContentScriptContext, failed: boolean) {
  if (await waitForGameBananaPage()) await mountUi(ctx, 'bgbui-original', OriginalButton, { failed });
}
