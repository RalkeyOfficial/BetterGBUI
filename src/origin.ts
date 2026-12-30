export const ORIGIN: string = import.meta.env.WXT_ORIGIN ?? 'https://gamebanana.com';

export const gb = (path: string): string => new URL(path, ORIGIN).href;

/** GameBanana's own page below our bar, for an address that has a view of ours. */
export const original = (path: string): string => gb(`${path}?bgbui=original`);
