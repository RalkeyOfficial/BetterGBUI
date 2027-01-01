/** The simple colours of a studio or club, which GameBanana sets as CSS variables. */
export type Colors = Record<string, string>;

const COLOR = /^(#[\da-f]{3,8}|[a-z]+|(rgb|hsl)a?\([\d\s.,%/a-z-]+\))$/i;

export function toColors(value: unknown): Colors {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([name, color]) => /^[a-z\d-]+$/i.test(name) && typeof color === 'string' && COLOR.test(color)));
}
