import { barSpace } from './ui/barSpace';

/** Stops GameBanana's page and leaves an empty document for ours. Must run before anything is awaited. */
export function replacePage(title: string): void {
  window.stop();
  const root = document.documentElement;
  root.innerHTML = `<head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
    <style>html { color-scheme: dark } body { margin: 0; background: #1a1a1a } ${barSpace('body')}</style></head><body></body>`;
  root.lang = 'en';
  document.title = title;
}
