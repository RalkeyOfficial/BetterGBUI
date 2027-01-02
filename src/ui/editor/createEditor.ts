import { Editor, Extension, type Extensions } from '@tiptap/core';
import type { EditorView } from '@tiptap/pm/view';
import { Details, DetailsContent, DetailsSummary } from '@tiptap/extension-details';
import { Highlight } from '@tiptap/extension-highlight';
import { Image } from '@tiptap/extension-image';
import { Link } from '@tiptap/extension-link';
import { Mention } from '@tiptap/extension-mention';
import { TableKit } from '@tiptap/extension-table';
import { TextAlign } from '@tiptap/extension-text-align';
import { Color, TextStyle } from '@tiptap/extension-text-style';
import { Youtube } from '@tiptap/extension-youtube';
import { Placeholder } from '@tiptap/extensions';
import { StarterKit } from '@tiptap/starter-kit';
import { findMembers } from '../../api/writing';
import { editHtml } from '../safeHtml';
import { sightOf } from '../sight';
import { SpanClass } from './spanClass';

const HINT = 'Write something';

export interface Person {
  id: number;
  name: string;
}
export interface MentionMenu {
  people: Person[];
  loading: boolean;
  /** Where the name is being typed. */
  at: DOMRect | null;
  choose(person: Person): void;
}
export interface EditorHooks {
  label: string;
  /** Free colours, highlights and alignment, which members buy. */
  styles: boolean;
  /** After every change to the text or the place of the cursor. */
  onState(): void;
  onLink(): void;
  /** Pictures that were pasted or dropped. */
  onPictures: ((files: File[]) => void) | null;
  onMention(menu: MentionMenu | null): void;
  /** Tells whether the key was for the menu. */
  onMentionKey(event: KeyboardEvent): boolean;
}

// The parts of a link that make it a mention, which the editor would otherwise drop when it reads one back.
const part = (name: string) => ({
  default: null,
  parseHTML: (element: Element) => element.getAttribute(`data-${name}`),
  renderHTML: (all: Record<string, unknown>) => (all[name] ? { [`data-${name}`]: all[name] } : {}),
});
const MentionLink = Link.extend({
  addAttributes() {
    return { ...this.parent?.(), id: part('id'), label: part('label'), type: part('type') };
  },
});

const mention = (hooks: Pick<EditorHooks, 'onMention' | 'onMentionKey'>) =>
  Mention.configure({
    renderHTML: ({ options, node }) => ['a', { href: `/members/${node.attrs.id}`, ...options.HTMLAttributes }, `@${node.attrs.label}`],
    suggestion: {
      char: '@',
      debounce: 200,
      minQueryLength: 1,
      items: ({ query }) => findMembers(query).catch(() => []),
      render: () => {
        const show = (props: { items: Person[]; loading?: boolean; clientRect?: (() => DOMRect | null) | null; command(attributes: { id: string; label: string }): void }) =>
          hooks.onMention({ people: props.items, loading: props.loading === true, at: props.clientRect?.() ?? null, choose: ({ id, name }) => props.command({ id: String(id), label: name }) });
        return { onStart: show, onUpdate: show, onKeyDown: ({ event }) => hooks.onMentionKey(event), onExit: () => hooks.onMention(null) };
      },
    },
  });

const picturesIn = (data: DataTransfer | null | undefined): File[] => [...(data?.files ?? [])].filter((file) => file.type.startsWith('image/'));

/** Everything the editor knows. What is not in it, it takes out of a text. */
export const extensionsOf = (hooks: Omit<EditorHooks, 'label' | 'onState' | 'onPictures'>): Extensions => [
  StarterKit.configure({ link: false }),
  MentionLink.configure({ autolink: true, openOnClick: false }),
  Image.configure({ inline: true }),
  Youtube,
  SpanClass,
  Details,
  DetailsContent,
  DetailsSummary,
  TableKit,
  mention(hooks),
  Placeholder.configure({ placeholder: HINT, showOnlyWhenEditable: false }),
  Extension.create({ name: 'linkKey', addKeyboardShortcuts: () => ({ 'Mod-l': () => (hooks.onLink(), true), 'Mod-L': () => (hooks.onLink(), true) }) }),
  ...(hooks.styles ? [TextStyle, Color, TextAlign.configure({ types: ['heading', 'paragraph'] }), Highlight.configure({ multicolor: true })] : []),
];

/** Tab goes on to what comes next on the page, except at the start of an item of a list and in a table. Elsewhere it would change the text of someone who only passes by. */
function isPassing(view: EditorView, event: KeyboardEvent): boolean {
  // The list of names takes this key itself.
  if (event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey || view.dom.hasAttribute('aria-activedescendant')) return false;
  const { $from, empty } = view.state.selection;
  let depth = $from.depth;
  while (depth && !['listItem', 'tableCell', 'tableHeader'].includes($from.node(depth).type.name)) depth--;
  const isStart = empty && $from.pos - $from.start(depth) === $from.depth - depth;
  return !depth || ($from.node(depth).type.name === 'listItem' && !isStart);
}

/** Around the cursor. */
const GAP = 12;
/** How far something has to scroll until what goes from `start` to `end` is between `from` and `to`. */
const wayTo = (start: number, end: number, from: number, to: number) => (end + GAP > to ? end + GAP - to : Math.min(0, start - GAP - from));
/** Scrolls the text, and then what it is in, until the line with the cursor can be seen. The editor itself does not know of bars over the page. */
function showCursor(view: EditorView): boolean {
  const { head } = view.state.selection;
  // A block of code or a table can be wider than the text.
  for (let at: Node | null = view.domAtPos(head).node; at && at !== view.dom.parentNode; at = at.parentNode) {
    if (!(at instanceof Element) || at.scrollWidth <= at.clientWidth) continue;
    const cursor = view.coordsAtPos(head);
    const box = at.getBoundingClientRect();
    at.scrollLeft += wayTo(cursor.left, cursor.right, box.left, box.right);
  }
  const bring = (scroller: Element, sight: { top: number; bottom: number }) => {
    const { top, bottom } = view.coordsAtPos(head);
    scroller.scrollTop += wayTo(top, bottom, sight.top, sight.bottom);
  };
  bring(view.dom, view.dom.getBoundingClientRect());
  const { scroller, ...sight } = sightOf(view.dom);
  bring(scroller, sight);
  return true;
}

/** The editor GameBanana uses, with the same parts, so both make the same markup from the same keys. */
export function createEditor(element: HTMLElement, html: string, hooks: EditorHooks): Editor {
  const take = (event: Event, data: DataTransfer | null | undefined) => {
    const files = picturesIn(data);
    if (!files.length || !hooks.onPictures) return false;
    event.preventDefault();
    hooks.onPictures(files);
    return true;
  };
  return new Editor({
    element,
    content: editHtml(html),
    injectCSS: false,
    enableInputRules: false,
    enablePasteRules: false,
    extensions: extensionsOf(hooks),
    editorProps: {
      attributes: { class: 'prose sheet', role: 'textbox', 'aria-multiline': 'true', 'aria-label': hooks.label, 'aria-placeholder': HINT },
      // The editor does nothing with what this takes, so the browser does what it does everywhere.
      handleDOMEvents: { keydown: isPassing },
      handleScrollToSelection: showCursor,
      transformPastedHTML: editHtml,
      handlePaste: (_view, event) => take(event, event.clipboardData),
      handleDrop: (_view, event, _slice, moved) => !moved && take(event, event.dataTransfer),
    },
    onTransaction: hooks.onState,
  });
}

/** The text as GameBanana stores it. */
export const htmlOf = (editor: Editor): string => (editor.isEmpty ? '' : editor.getHTML());
export function setHtml(editor: Editor, html: string): void {
  editor.commands.setContent(editHtml(html));
}
