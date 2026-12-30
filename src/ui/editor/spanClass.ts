import { Mark } from '@tiptap/core';
import { COLORS } from '../safeHtml';

const CLASSES = [...COLORS.map((name) => `${name}Color`), 'Spoiler'];

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    spanClass: { setSpanClass(name: string): ReturnType; unsetSpanClass(): ReturnType; toggleSpanClass(name: string): ReturnType };
  }
}

/** GameBanana's own colours and spoilers: a `span` with one class. */
export const SpanClass = Mark.create({
  name: 'spanClass',
  addAttributes: () => ({ class: { parseHTML: (element: Element) => CLASSES.find((name) => element.classList.contains(name)) } }),
  parseHTML: () => [{ tag: 'span', getAttrs: (element) => CLASSES.some((name) => element.classList.contains(name)) && null }],
  renderHTML: ({ HTMLAttributes }) => ['span', HTMLAttributes, 0],
  addCommands() {
    return {
      setSpanClass: (name) => ({ commands }) => commands.setMark(this.name, { class: name }),
      unsetSpanClass: () => ({ commands }) => commands.unsetMark(this.name),
      toggleSpanClass: (name) => ({ commands }) => commands.toggleMark(this.name, { class: name }),
    };
  },
});
