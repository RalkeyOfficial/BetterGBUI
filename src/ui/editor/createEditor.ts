import { Editor, Extension, type Extensions } from '@tiptap/core';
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
