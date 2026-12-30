/** Page styles that keep content clear of our fixed bar, which has a second row in narrow windows. */
export const barSpace = (selector: string): string => `
  html { scroll-padding-top: 72px }
  ${selector} { padding-top: 56px !important }
  @media (max-width: 759px) { ${selector} { padding-top: 104px !important } }`;
