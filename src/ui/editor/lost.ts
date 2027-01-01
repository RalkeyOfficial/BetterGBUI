import { createNodeFromContent, getHTMLFromFragment, getSchema } from '@tiptap/core';
import type { Node as Doc } from '@tiptap/pm/model';
import { ORIGIN } from '../../origin';
import { DROP, editHtml, hex } from '../safeHtml';
import { extensionsOf } from './createEditor';

/** The text as the editor would give it back. */
function edited(html: string, styles: boolean): string {
  const schema = getSchema(extensionsOf({ styles, onLink() {}, onMention() {}, onMentionKey: () => false }));
  // Without `slice` it is a whole document.
  return getHTMLFromFragment((createNodeFromContent(editHtml(html), schema, { slice: false }) as Doc).content, schema);
}

/** What the editor writes with another name. */
const SAME: Record<string, string> = { b: 'strong', i: 'em', del: 's' };

/** Attributes that do nothing for the reader, and values that are so without them too. */
const IDLE = new Set(['rel on <a>', 'target on <a>', 'class on <a>', 'data-mention-suggestion-char on <a>']);
const USUAL = new Set(['alt on <img>=', 'colspan on <td>=1', 'rowspan on <td>=1', 'colspan on <th>=1', 'rowspan on <th>=1']);

function address(value: string): string {
  if (!URL.canParse(value, ORIGIN)) return value;
  const url = new URL(value, ORIGIN);
  if (url.protocol === 'http:') url.protocol = 'https:';
  // YouTube has the same player at two names, and `rel` only says what it offers after the video.
  url.hostname = url.hostname.replace('youtube-nocookie.com', 'youtube.com');
  if (/(^|\.)youtube\.com$/.test(url.hostname)) url.searchParams.delete('rel');
  return url.href;
}

/** Each colour in one form, and everything else as it is. */
function plain(value: string): string {
  const color = hex(value).replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3');
  return (color || value.trim()).toLowerCase();
}

function valuesOf({ name, value }: Attr): string[] {
  if (name === 'class') return value.split(/\s+/).filter(Boolean);
  if (name === 'src' || name === 'href') return [address(value)];
  if (name === 'open' || name === 'allowfullscreen') return [''];
  if (name === 'data-color') return [plain(value)];
  if (name !== 'style') return [value];
  const styles = value.split(';').map((style) => style.split(':').map(plain)).filter((style) => style.length > 1);
  return styles.map((style) => style.join(':')).filter((style) => style !== 'text-align:left');
}

/** An element and its attributes: the name for people, and for attributes `=` with the value. */
function partsOf(element: Element): string[] {
  const tag = `<${SAME[element.localName] ?? element.localName}>`;
  const attributes = [...element.attributes].flatMap((attribute) => {
    const name = `${attribute.name} on ${tag}`;
    return IDLE.has(name) ? [] : valuesOf(attribute).map((value) => `${name}=${value}`);
  });
  const own = attributes.filter((part) => !USUAL.has(part));
  // A span does nothing by itself.
  return tag === '<span>' ? own : [tag, ...own];
}

/** What counts as one thing, whatever is in it. */
const WHOLE = new Set([...DROP, 'IMG', 'HR', 'BR', 'INPUT']);
const isWhole = (element: Element) => WHOLE.has(element.localName.toUpperCase());

/** All elements without anything in them. */
const EMPTY = 'empty';

/** How often each letter and each whole thing is in the text, under '', and how often within each part. */
type Counts = Map<string, Map<string, number>>;

/** Before the editor had it, elements with nothing in them and no attributes do not count, nor do empty paragraphs at the end. */
function read(html: string, before: boolean): Counts {
  // Without `<body>`, a style or script in front ends up in the head.
  const { body } = new DOMParser().parseFromString(`<body>${html}`, 'text/html');
  const counts: Counts = new Map();
  const count = (what: string, parts: string[]) => {
    const within = counts.get(what) ?? new Map<string, number>();
    counts.set(what, within);
    for (const part of ['', ...parts]) within.set(part, (within.get(part) ?? 0) + 1);
  };
  const isEmpty = (element: Element) => !element.textContent?.trim() && ![...element.querySelectorAll('*')].some(isWhole);
  const walk = (node: Node, around: string[]) => {
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) for (const letter of child.textContent!.replace(/\s+/g, '')) count(letter, around);
      if (child.nodeType !== Node.ELEMENT_NODE) continue;
      const element = child as Element;
      const own = partsOf(element);
      const parts = [...around, ...own];
      if (isWhole(element)) count(`<${element.localName}>${address(element.getAttribute('src') ?? '').split('?')[0]}`, parts);
      else {
        if (isEmpty(element) && (!before || own.some((part) => part.includes('=')))) count(EMPTY, own);
        walk(element, parts);
      }
    }
  };
  while (before && body.lastElementChild?.matches('p:not(:has(:not(br)))') && !body.lastElementChild.textContent?.trim()) body.lastElementChild.remove();
  walk(body, []);
  return counts;
}

/** What the editor would take out of this text, in words for people. */
export function lostIn(html: string, styles: boolean): string[] {
  const after = read(edited(html, styles), false);
  const lost = new Set<string>();
  for (const [what, parts] of read(html, true)) {
    const gone = (part: string) => (parts.get(part) ?? 0) - (after.get(what)?.get(part) ?? 0);
    const missing = what === EMPTY ? 0 : Math.max(0, gone(''));
    if (missing) lost.add(/^<.+?>/.exec(what)?.[0] ?? 'some of the text');
    for (const part of parts.keys()) {
      const name = part.split('=')[0]!;
      // What went away with its element is not named as well.
      const along = name.includes(' on ') ? Math.max(missing, gone(name.split(' on ')[1]!)) : missing;
      if (part && gone(part) > along) lost.add(name);
    }
  }
  return [...lost];
}
