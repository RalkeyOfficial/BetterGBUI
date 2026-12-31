import { text } from './entries';

export interface OwnText {
  title: string;
  /** As the member wrote it, so only for `postHtml`. */
  html: string;
  /** Too much for the narrow column. */
  wide: boolean;
}
export interface OwnTexts {
  texts: OwnText[];
  /** How many apps by others are on the profile. */
  apps: number;
}

/** Where the code that starts at `from` ends. A `?>` in a string is not the end. */
function endOfCode(template: string, from: number): number {
  let quote = '';
  for (let i = from; i < template.length; i++) {
    const char = template[i]!;
    if (quote) {
      if (char === '\\') i++;
      else if (char === quote) quote = '';
    } else if (char === '"' || char === "'") quote = char;
    else if (template.startsWith('?>', i)) return i + 2;
  }
  const next = template.indexOf('?>', from);
  return next < 0 ? template.length : next + 2;
}

/** Takes out GameBanana's code and comments, and gives what the code was. */
function withoutCode(template: string): { html: string; code: string } {
  let html = '';
  let code = '';
  // The layout is written as if it stands within code.
  let at = /^\s*\?>/.exec(template)?.[0].length ?? 0;
  const lastClosed = template.lastIndexOf('-->');
  while (at < template.length) {
    const next = template.slice(at).search(/<\?|<!--/);
    if (next < 0) return { html: html + template.slice(at), code };
    html += template.slice(at, at + next);
    at += next;
    const isComment = template.startsWith('<!--', at);
    const closed = isComment && at + 2 <= lastClosed ? template.indexOf('-->', at + 2) : -1;
    // A comment that never ends would take the rest of the page along.
    const end = !isComment ? endOfCode(template, at + 2) : closed < 0 ? at + 4 : closed + 3;
    if (!isComment) code += template.slice(at, end);
    at = end;
  }
  return { html, code };
}

const BLOCK = 'module, .PageModule';
/** Elements that `postHtml` leaves out, which would let their words run into each other. */
const LIKE_DIV = 'module, row, column, section, article, header, footer, main, aside, center, figure, dl, dd, dt';

/** Without a word or picture there is nothing to show. */
const saysSomething = (element: Element) => /[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(element.textContent ?? '') || element.querySelector('img, iframe') !== null;

/** What a member wrote into the layout of their profile themselves, between the parts of GameBanana. */
export function readTemplate(template: string): OwnTexts {
  const { html, code } = withoutCode(template);
  const { body } = new DOMParser().parseFromString(html, 'text/html');
  for (const element of body.querySelectorAll('style, script, link, meta, noscript, template')) element.remove();
  const texts: OwnText[] = [];

  function add(element: Element): void {
    if (!saysSomething(element)) return;
    const heading = element.querySelector('h1, h2, h3');
    const title = text(heading?.innerHTML);
    if (title) {
      heading!.remove();
      // Then it is all there is.
      if (!saysSomething(element)) element.append(heading!);
    }
    const length = (element.textContent ?? '').replace(/\s+/g, ' ').trim().length;
    for (const one of [...element.querySelectorAll(LIKE_DIV)]) {
      const div = one.ownerDocument.createElement('div');
      const strong = one.tagName === 'DT' && one.ownerDocument.createElement('strong');
      (strong || div).append(...one.childNodes);
      if (strong) div.append(strong);
      one.replaceWith(div);
    }
    texts.push({ title: element.contains(heading) ? '' : title, html: element.innerHTML.trim(), wide: length >= 160 || element.querySelectorAll('img').length >= 3 });
  }

  for (const block of [...body.querySelectorAll(BLOCK)]) {
    if (block.parentElement?.closest(BLOCK)) continue;
    add(block);
    block.remove();
  }
  add(body);
  return { texts, apps: (code.match(/_aThirdPartyModules/g) ?? []).length };
}
