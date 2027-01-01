/** Whether nothing on the page has the focus, or only something that was turned off meanwhile. */
export function unfocused(near: Element): boolean {
  const now = (near.getRootNode() as ShadowRoot).activeElement;
  return now ? now.matches(':disabled') : document.activeElement === document.body;
}
