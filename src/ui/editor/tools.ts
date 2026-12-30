import type { Editor } from '@tiptap/core';
import type { IconName } from '../icons';

export type Panel = 'link' | 'image' | 'video' | 'emoji' | 'color' | 'highlight' | 'keys';
export interface Tool {
  icon: IconName;
  name: string;
  keys?: string;
  /** Opens something to choose from, or does its work at once. */
  panel?: Panel;
  run?(editor: Editor): boolean;
  on?(editor: Editor): boolean;
}

const mark = (icon: IconName, name: string, keys: string, type: 'Bold' | 'Italic' | 'Underline' | 'Strike' | 'Code'): Tool => ({
  icon,
  name,
  keys,
  run: (e) => e.chain().focus()[`toggle${type}`]().run(),
  on: (e) => e.isActive(type.toLowerCase()),
});
const heading = (level: 1 | 2 | 3, name: string): Tool => ({
  icon: `heading-${level}`,
  name,
  keys: `Ctrl+Alt+${level}`,
  run: (e) => e.chain().focus().toggleHeading({ level }).run(),
  on: (e) => e.isActive('heading', { level }),
});
const align = (icon: IconName, name: string, to: string, key: string): Tool => ({ icon, name, keys: `Ctrl+Shift+${key}`, run: (e) => e.chain().focus().setTextAlign(to).run(), on: (e) => e.isActive({ textAlign: to }) });

/** Every button of GameBanana's editor. The last group but one is for members with free styles. */
export const toolGroups = (styles: boolean): Tool[][] => [
  [mark('bold', 'Bold', 'Ctrl+B', 'Bold'), mark('italic', 'Italic', 'Ctrl+I', 'Italic'), mark('underline', 'Underline', 'Ctrl+U', 'Underline'), mark('strikethrough', 'Strikethrough', 'Ctrl+Shift+S', 'Strike')],
  [heading(1, 'Large heading'), heading(2, 'Medium heading'), heading(3, 'Small heading')],
  [
    { icon: 'list', name: 'Bullet list', keys: 'Ctrl+Shift+8', run: (e) => e.chain().focus().toggleBulletList().run(), on: (e) => e.isActive('bulletList') },
    { icon: 'list-ordered', name: 'Numbered list', keys: 'Ctrl+Shift+7', run: (e) => e.chain().focus().toggleOrderedList().run(), on: (e) => e.isActive('orderedList') },
  ],
  [
    { icon: 'link', name: 'Link', keys: 'Ctrl+L', panel: 'link', on: (e) => e.isActive('link') },
    { icon: 'image', name: 'Picture from an address', panel: 'image' },
    { icon: 'square-play', name: 'YouTube video', panel: 'video' },
    { icon: 'smile', name: 'Emoji', panel: 'emoji' },
    { icon: 'at-sign', name: 'Mention a member', keys: '@', run: (e) => e.chain().focus().insertContent(/\S$/.test(e.state.selection.$from.nodeBefore?.text ?? '') ? ' @' : '@').run() },
  ],
  [
    { icon: 'palette', name: 'Text colour', panel: 'color' },
    { icon: 'eye-off', name: 'Spoiler', run: (e) => e.chain().focus().toggleSpanClass('Spoiler').run(), on: (e) => e.isActive('spanClass', { class: 'Spoiler' }) },
    mark('code', 'Code in the text', 'Ctrl+E', 'Code'),
    { icon: 'square-code', name: 'Code block', keys: 'Ctrl+Alt+C', run: (e) => e.chain().focus().toggleCodeBlock().run(), on: (e) => e.isActive('codeBlock') },
    { icon: 'minus', name: 'Line', run: (e) => e.chain().focus().setHorizontalRule().run() },
  ],
  ...(styles
    ? [[{ icon: 'highlighter', name: 'Highlight', keys: 'Ctrl+Shift+H', panel: 'highlight', on: (e) => e.isActive('highlight') } as Tool, align('align-left', 'Align left', 'left', 'L'), align('align-center', 'Centre', 'center', 'E'), align('align-right', 'Align right', 'right', 'R'), align('align-justify', 'Justify', 'justify', 'J')]]
    : []),
  [
    { icon: 'undo-2', name: 'Undo', keys: 'Ctrl+Z', run: (e) => e.chain().focus().undo().run() },
    { icon: 'redo-2', name: 'Redo', keys: 'Ctrl+Shift+Z', run: (e) => e.chain().focus().redo().run() },
    { icon: 'keyboard', name: 'Shortcuts', panel: 'keys' },
  ],
];

/** Shortcuts without a button. */
export const MORE_KEYS: [string, string][] = [['Quote', 'Ctrl+Shift+B'], ['New line without a gap', 'Shift+Enter']];

export const keysHere = (keys: string): string => (/Mac/.test(navigator.platform) ? keys.replace('Ctrl', '⌘').replace('Alt', '⌥') : keys);
