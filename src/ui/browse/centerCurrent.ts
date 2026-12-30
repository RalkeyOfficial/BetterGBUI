/** Scrolls a row of tabs sideways until the chosen one is in the middle. */
export function centerCurrent(row: HTMLElement): void {
  if (row.scrollWidth <= row.clientWidth) return;
  const current = row.querySelector<HTMLElement>(':scope > [aria-current], :scope > .here');
  if (current) row.scrollLeft = current.offsetLeft - row.offsetLeft - (row.clientWidth - current.offsetWidth) / 2;
}
