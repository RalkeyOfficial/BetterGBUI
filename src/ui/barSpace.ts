/** Page styles that keep content clear of our bar. In narrow windows it has a second row and scrolls away with the page. */
export const barSpace = (selector: string): string => `
  html { scroll-padding-top: 72px }
  ${selector} { padding-top: 56px !important }
  @media (max-width: 759px) { html { scroll-padding-top: 8px } ${selector} { padding-top: 104px !important } }`;

/** Reserves a column on the left for the list of settings sections. In narrower windows the list is a row above the page. */
export const sideSpace = `
  @media (min-width: 1100px) { body { padding-left: 264px !important } }`;
