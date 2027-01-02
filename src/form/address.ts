/** Such as `example.com/a`, also with letters that are not from A to Z. */
const BARE = /^(?:[\p{L}\p{N}-]+\.)+\p{L}{2,}(?::\d+)?(?:[/?#]|$)/u;

/** What someone typed as a web address, which gets `https://` when that is not there. Empty when it is none. */
export function addressOf(text: string): string {
  const given = text.trim().replace(/^\/\//, '');
  const address = BARE.test(given) ? `https://${given}` : given;
  const isWhole = /^https?:\/\/[^\s/?#]+\.[^\s/?#]+(?:[/?#]\S*)?$/i.test(address) && URL.canParse(address);
  return isWhole ? address : '';
}
