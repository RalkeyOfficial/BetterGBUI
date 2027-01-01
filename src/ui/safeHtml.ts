import { ORIGIN } from '../origin';
import { readable, textOn } from './readable';

/** Gone with everything inside. */
export const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'SVG', 'MATH', 'OBJECT', 'EMBED', 'TEMPLATE', 'NOSCRIPT', 'TITLE', 'TEXTAREA', 'SELECT']);

/** Makes the safe version of an element: null keeps only what is inside it. */
type Make = (element: Element, tag: string) => Element | null;

function copy(from: Node, to: Node, make: Make, after?: (tag: string, to: Node) => void): void {
  for (const node of from.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) to.appendChild(document.createTextNode(node.textContent ?? ''));
    if (node.nodeType !== Node.ELEMENT_NODE) continue;
    const element = node as Element;
    const tag = element.tagName.toUpperCase();
    const made = make(element, tag);
    if (made) to.appendChild(made);
    if (!DROP.has(tag)) copy(element, made ?? to, make, after);
    after?.(tag, to);
  }
}

/** Text by others is not cleaned but built up again, so what we do not know cannot get through. */
function rebuild(html: string, make: Make, after?: (tag: string, to: Node) => void): HTMLElement {
  const clean = document.createElement('div');
  // A parsed document is never shown and does not run scripts or load pictures.
  copy(new DOMParser().parseFromString(html, 'text/html').body, clean, make, after);
  return clean;
}

function create(tag: string, attributes: Record<string, string | null | undefined> = {}): Element {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) if (value != null) element.setAttribute(name, value);
  return element;
}

function webAddress(value: string | null): URL | null {
  if (!value || value.startsWith('#')) return null;
  try {
    const url = new URL(value, ORIGIN);
    return /^https?:$/.test(url.protocol) ? url : null;
  } catch {
    return null;
  }
}

function safeLink(value: string | null): Element | null {
  const url = webAddress(value);
  return url && create('a', { href: url.href, rel: 'noopener' });
}

const PLAIN = new Set(['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'CODE', 'PRE', 'H3']);
const BLOCKS = new Set(['DIV', 'TR', 'SECTION', 'ARTICLE', 'DL', 'DD', 'DT', 'CENTER', 'DETAILS', 'SUMMARY', 'FIGURE']);

/** For notes and rules: only plain formatting and links, without pictures. */
export function safeHtml(html: string): string {
  const make: Make = (element, tag) => {
    if (PLAIN.has(tag)) return create(tag);
    if (/^H[1-6]$/.test(tag)) return create('h3');
    return tag === 'A' ? safeLink(element.getAttribute('href')) : null;
  };
  // Without its element, text would run into what comes next.
  return rebuild(html, make, (tag, to) => {
    if (BLOCKS.has(tag)) to.appendChild(document.createElement('br'));
    if (/^T[DH]$/.test(tag)) to.appendChild(document.createTextNode(' '));
  }).innerHTML;
}

const RICH = new Set([
  ...['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'DEL', 'INS', 'SUB', 'SUP', 'SMALL', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'CODE', 'PRE', 'HR', 'DIV', 'SPAN', 'MARK'],
  ...['DETAILS', 'SUMMARY', 'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TH', 'TD'],
]);
export const COLORS = ['Red', 'Green', 'Blue', 'Orange', 'Purple', 'Grey'] as const;
const CLASSES = new Set([...COLORS.map((name) => `${name}Color`), 'Spoiler']);

const HEX = /^#([\da-f]{3}|[\da-f]{6})$/i;
/** GameBanana's editor writes colours as numbers, browsers give them back as `rgb()`. */
export function hex(value: string): string {
  const parts = /^rgb\((\d{1,3}), ?(\d{1,3}), ?(\d{1,3})\)$/.exec(value.trim());
  const color = parts ? `#${parts.slice(1).map((n) => Math.min(255, Number(n)).toString(16).padStart(2, '0')).join('')}` : value.trim();
  return HEX.test(color) ? color : '';
}

/** The three styles members can choose. Everything else in a style is left out. */
function styleOf(element: Element, forEditor: boolean, ground?: string): string | null {
  const given = Object.fromEntries((element.getAttribute('style') ?? '').split(';').map((part) => part.split(':').map((s) => s.trim())));
  if (element.tagName === 'MARK') {
    const highlight = hex(element.getAttribute('data-color') ?? '') || hex(given['background-color'] ?? '');
    return highlight && `background-color: ${highlight}${forEditor ? '' : `; color: ${textOn(highlight)}`}`;
  }
  const color = hex(given.color ?? '') || (element.tagName === 'FONT' ? hex(element.getAttribute('color') ?? '') : '');
  const behind = forEditor ? hex(given['background-color'] ?? '') : '';
  const align = /^(center|right|justify)$/.exec(given['text-align'] ?? '')?.[0];
  return [color && `color: ${forEditor ? color : readable(color, ground)}`, behind && `background-color: ${behind}`, align && `text-align: ${align}`].filter(Boolean).join('; ') || null;
}

const youtubeId = (url: URL | null): string | undefined =>
  url && /(^|\.)youtube(-nocookie)?\.com$/.test(url.hostname) ? /^\/embed\/([\w-]{11})$/.exec(url.pathname)?.[1] : undefined;

function rich(element: Element, tag: string, forEditor: boolean, ground?: string): Element | null {
  const own = (name: string) => element.getAttribute(name);
  if (tag === 'FONT') return create('span', { style: styleOf(element, forEditor, ground) });
  if (!RICH.has(tag)) return null;
  const made = create(tag, {
    style: styleOf(element, forEditor, ground) || null,
    class: tag === 'SPAN' ? [...element.classList].filter((name) => CLASSES.has(name)).join(' ') || null : null,
    open: tag === 'DETAILS' && element.hasAttribute('open') ? '' : null,
  });
  if (tag === 'TD' || tag === 'TH')
    for (const name of ['colspan', 'rowspan']) if (/^([1-9]|[1-4]\d)$/.test(own(name) ?? '')) made.setAttribute(name, own(name)!);
  if (forEditor && tag === 'MARK' && made.hasAttribute('style')) made.setAttribute('data-color', made.getAttribute('style')!.split(' ')[1]!);
  if (forEditor && tag === 'DIV' && own('data-type') === 'detailsContent') made.setAttribute('data-type', 'detailsContent');
  return made;
}

function sized(from: Element, to: Element): Element {
  for (const name of ['width', 'height']) if (/^[1-9]\d{0,3}$/.test(from.getAttribute(name) ?? '')) to.setAttribute(name, from.getAttribute(name)!);
  return to;
}

function safePicture(element: Element): Element | null {
  const url = webAddress(element.getAttribute('src'));
  if (!url) return null;
  url.protocol = 'https:';
  return sized(element, create('img', { src: url.href, alt: element.getAttribute('alt') ?? '' }));
}

export interface PostHtml {
  html: string;
  heads: { level: number; id: string; name: string }[];
  /** The number of characters without markup. */
  length: number;
  pictures: number;
}

/** For posts and comments: what GameBanana's editor can make. With `anchors`, its headings can be jumped to. `ground` is what the text stands on, when that is not our own background. */
export function postHtml(html: string, anchors = false, ground?: string): PostHtml {
  const levels = new Map<Element, number>();
  const clean = rebuild(html, (element, tag) => {
    if (/^H[1-6]$/.test(tag)) {
      const level = Math.min(3, Number(tag[1]));
      // The title of the page and those of its parts come first.
      const made = create(`h${level + 2}`, { style: styleOf(element, false, ground) });
      levels.set(made, level);
      return made;
    }
    if (tag === 'A') {
      const made = safeLink(element.getAttribute('href'));
      if (made && element.getAttribute('data-type') === 'mention') made.setAttribute('class', 'mention');
      return made;
    }
    if (tag === 'IMG') {
      const made = safePicture(element);
      made?.setAttribute('loading', 'lazy');
      if (made && element.classList.contains('smilies')) made.setAttribute('class', 'smilies');
      return made;
    }
    if (tag === 'IFRAME') {
      const url = webAddress(element.getAttribute('src'));
      const video = youtubeId(url);
      const made = video ? create('button', { type: 'button', class: 'film', 'data-video': video }) : url && safeLink(url.href);
      if (made) made.textContent = video ? 'Play the video' : url!.hostname;
      return made;
    }
    const made = rich(element, tag, false, ground);
    if (made?.classList.contains('Spoiler')) for (const [name, value] of [['tabindex', '0'], ['role', 'button'], ['aria-label', 'Spoiler'], ['aria-expanded', 'false']] as const) made.setAttribute(name, value);
    if (tag === 'UL' && element.getAttribute('data-type') === 'taskList') made!.setAttribute('class', 'tasks');
    if (tag === 'LI' && element.getAttribute('data-checked') === 'true') made!.setAttribute('class', 'done');
    return made;
  });
  const heads = [...levels].flatMap(([element, level], i) => {
    const name = (element.textContent ?? '').replace(/\s+/g, ' ').trim();
    return name ? [{ element, level, name, i }] : [];
  });
  const found = heads.map(({ element, level, name }, i) => {
    if (anchors) element.setAttribute('id', `head-${i}`);
    return { level, id: `head-${i}`, name };
  });
  return { html: clean.innerHTML, heads: found, length: clean.textContent?.length ?? 0, pictures: clean.querySelectorAll('img:not(.smilies)').length };
}

/** For the editor, which needs GameBanana's own form of everything it can make. */
export const editHtml = (html: string): string =>
  rebuild(html, (element, tag) => {
    const own = (name: string) => element.getAttribute(name);
    if (/^H[1-6]$/.test(tag)) return create(`h${Math.min(3, Number(tag[1]))}`, { style: styleOf(element, true) });
    if (tag === 'IMG') return safePicture(element);
    if (tag === 'A') {
      const url = webAddress(own('href'));
      const mention = own('data-type') === 'mention' && /^\d+$/.test(own('data-id') ?? '');
      return url && create('a', { href: url.href, ...(mention && { 'data-type': 'mention', 'data-id': own('data-id'), 'data-label': own('data-label') }) });
    }
    if (tag === 'IFRAME') {
      const video = youtubeId(webAddress(own('src')));
      if (!video) return null;
      const box = create('div', { 'data-youtube-video': '' });
      box.appendChild(sized(element, create('iframe', { src: `https://www.youtube.com/embed/${video}` })));
      return box;
    }
    const made = rich(element, tag, true);
    if (tag === 'UL' && own('data-type') === 'taskList') made!.setAttribute('data-type', 'taskList');
    if (tag === 'LI' && /^(true|false)$/.test(own('data-checked') ?? '')) {
      made!.setAttribute('data-type', 'taskItem');
      made!.setAttribute('data-checked', own('data-checked')!);
    }
    return made;
  }).innerHTML;
