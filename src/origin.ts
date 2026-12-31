export const ORIGIN: string = import.meta.env.WXT_ORIGIN ?? 'https://gamebanana.com';

export const gb = (path: string): string => new URL(path, ORIGIN).href;

/** GameBanana's own page below our bar, for an address that has a view of ours. */
export const original = (path: string): string => gb(`${path}?bgbui=original`);

const { protocol, hostname } = new URL(ORIGIN);

/** Whether an address is on GameBanana or one of its own servers. */
export function isGameBanana(address: string): boolean {
  if (!URL.canParse(address)) return false;
  const url = new URL(address);
  return url.protocol === protocol && (url.hostname === hostname || url.hostname.endsWith(`.${hostname}`));
}
