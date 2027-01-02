import { GENERIC } from '../fixtures/forms.ts';

/** Runs the scripts of the page of a form, as the browser does in a frame. */
export function runScripts(page: Document, frame: Element | null = null): void {
  const inline = [...page.querySelectorAll('script:not([src])')].map((one) => one.textContent);
  new Function('document', 'window', 'frameElement', [GENERIC, ...inline].join('\n'))(page, { addEventListener() {} }, frame);
}
