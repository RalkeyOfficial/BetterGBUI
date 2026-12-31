import { VueQueryPlugin } from '@tanstack/vue-query';
import { createApp, type Component } from 'vue';
import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { createShadowRootUi } from 'wxt/utils/content-script-ui/shadow-root';
import { queryClient } from '../queries/client';
import './base.css';

let font: FontFace | undefined;

// Fonts do not load from styles inside a shadow root, so the page itself gets this one.
function loadFont(): void {
  if (font) return;
  font = new FontFace('Geist', `url(${browser.runtime.getURL('/fonts/geist.woff2')})`, { weight: '100 900' });
  document.fonts.add(font);
  font.load().catch(() => {});
}

/** Puts a component at the top of the page, but below our bar, apart from the page's own styles. */
export async function mountUi(
  ctx: ContentScriptContext,
  name: string,
  component: Component,
  props: Record<string, unknown> = {},
  onError?: (error: unknown) => void,
): Promise<HTMLElement> {
  loadFont();
  const ui = await createShadowRootUi(ctx, {
    name,
    position: 'inline',
    ...(document.querySelector('bgbui-bar')
      ? { anchor: 'bgbui-bar', append: 'after' as const }
      : { anchor: 'body', append: 'first' as const }),
    isolateEvents: true,
    onMount(container) {
      container.classList.add('bgbui-root');
      const app = createApp(component, props);
      app.use(VueQueryPlugin, { queryClient });
      if (onError) app.config.errorHandler = onError;
      app.mount(container);
      return app;
    },
    onRemove: (app) => app?.unmount(),
  });
  ui.mount();
  return ui.shadowHost;
}
