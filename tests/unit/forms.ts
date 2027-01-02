import { cleanPage } from '../../src/form/frame';
import { GENERIC, modForm } from '../fixtures/forms.ts';

/** Runs the scripts of the page of a form, as the browser does in a frame. */
export function runScripts(page: Document, frame: Element | null = null): void {
  const inline = [...page.querySelectorAll('script:not([src])')].map((one) => one.textContent);
  new Function('document', 'window', 'frameElement', [GENERIC, ...inline].join('\n'))(page, { addEventListener() {} }, frame);
}

/** The page of the form with its scripts done, after changing its HTML. */
export function formPage(change = (html: string) => html): Document {
  const page = new DOMParser().parseFromString(cleanPage(change(modForm(19567))), 'text/html');
  page.querySelector('body > script:last-of-type')!.remove();
  runScripts(page);
  return page;
}
