const TEXT = '[contenteditable="true"], textarea';

/** The first of these in a part that is on screen. The editor is out of sight while someone sees its source. */
export const firstIn = (root: Element, selector: string): HTMLElement | undefined => [...root.querySelectorAll<HTMLElement>(selector)].find((one) => one.checkVisibility?.() !== false);

/** Where someone begins in a part that says so with `data-start`, because that is what is still open in it. */
export function startIn(box: Element): HTMLElement | undefined {
  const marked = firstIn(box, '[data-start]');
  const field = ':is(input, select, textarea, button, [contenteditable="true"], [tabindex])';
  // An editor has buttons above its text.
  return !marked || marked.matches(field) ? marked : (firstIn(marked, 'input:checked') ?? firstIn(marked, TEXT) ?? firstIn(marked, field));
}
