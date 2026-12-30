export const ORIGIN: string = import.meta.env.WXT_ORIGIN ?? 'https://gamebanana.com';

export const gb = (path: string): string => new URL(path, ORIGIN).href;
