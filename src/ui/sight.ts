const parentOf = (at: Element): Element | null => at.parentElement ?? (at.getRootNode() as ShadowRoot).host ?? null;

/** Where something can be seen, from the top of the window: in the box that scrolls around it, or on the page between the bars that cover it. Those are in the scroll padding of the page. */
export function sightOf(element: Element): { scroller: Element; top: number; bottom: number } {
  const page = document.documentElement;
  for (let at = parentOf(element); at && at !== document.body && at !== page; at = parentOf(at)) {
    if (!/auto|scroll/.test(getComputedStyle(at).overflowY)) continue;
    const { top, bottom } = at.getBoundingClientRect();
    return { scroller: at, top, bottom };
  }
  const { scrollPaddingTop, scrollPaddingBottom } = getComputedStyle(page);
  return { scroller: page, top: parseFloat(scrollPaddingTop) || 0, bottom: window.innerHeight - (parseFloat(scrollPaddingBottom) || 0) };
}
