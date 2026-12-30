import { gb } from '../origin';

const KEEP = new Set(['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'CODE', 'PRE', 'H3']);
const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'SVG', 'MATH', 'OBJECT', 'EMBED', 'TEMPLATE', 'NOSCRIPT', 'TITLE', 'TEXTAREA', 'SELECT']);
const BLOCKS = new Set(['DIV', 'TR', 'SECTION', 'ARTICLE', 'DL', 'DD', 'DT', 'CENTER', 'DETAILS', 'SUMMARY', 'FIGURE']);

function copy(from: Node, to: Node): void {
  for (const node of from.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) to.appendChild(document.createTextNode(node.textContent ?? ''));
    if (node.nodeType !== Node.ELEMENT_NODE) continue;
    const element = node as Element;
    const tag = element.tagName.toUpperCase();
    if (DROP.has(tag)) continue;
    let made: Element | null = null;
    if (KEEP.has(tag)) made = document.createElement(tag);
    else if (/^H[1-6]$/.test(tag)) made = document.createElement('h3');
    else if (tag === 'A') made = safeLink(element.getAttribute('href'));
    if (made) to.appendChild(made);
    copy(element, made ?? to);
    // Without its element, text would run into what comes next.
    if (BLOCKS.has(tag)) to.appendChild(document.createElement('br'));
    if (/^T[DH]$/.test(tag)) to.appendChild(document.createTextNode(' '));
  }
}

function safeLink(href: string | null): Element | null {
  let url: URL;
  try {
    url = new URL(gb(href ?? ''));
  } catch {
    return null;
  }
  if (!/^https?:$/.test(url.protocol)) return null;
  const a = document.createElement('a');
  a.setAttribute('href', url.href);
  a.setAttribute('rel', 'noopener');
  return a;
}

/** Text written by others: only plain formatting and links to web addresses are built up again, without any attributes. */
export function safeHtml(html: string): string {
  const clean = document.createElement('div');
  // A parsed document is never shown and does not run scripts or load pictures.
  copy(new DOMParser().parseFromString(html, 'text/html').body, clean);
  return clean.innerHTML;
}
