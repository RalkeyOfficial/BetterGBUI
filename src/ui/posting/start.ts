/** Where someone begins in a part that says so with `data-start`, because that is what is still open in it. */
export function startIn(box: Element): HTMLElement | null {
  const marked = box.querySelector<HTMLElement>('[data-start]');
  const field = ':is(input, select, textarea, button, [contenteditable="true"], [tabindex])';
  return !marked || marked.matches(field) ? marked : (marked.querySelector<HTMLElement>('input:checked') ?? marked.querySelector<HTMLElement>(field));
}
