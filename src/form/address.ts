/** Such as `example.com/a`, also with letters that are not from A to Z. */
const BARE = /^(?:[\p{L}\p{N}-]+\.)+\p{L}{2,}(?::\d+)?(?:[/?#]|$)/u;

/** What someone typed as a web address, which gets `https://` when that is not there. Empty when it is none. */
export function addressOf(text: string): string {
  const given = text.trim().replace(/^\/\//, '');
  const address = BARE.test(given) ? `https://${given}` : given;
  const isWhole = /^https?:\/\/[^\s/?#]+\.[^\s/?#]+(?:[/?#]\S*)?$/i.test(address) && URL.canParse(address);
  return isWhole ? address : '';
}

/** What to say about texts that stand where a web address belongs, or nothing when all of them are one or empty. */
export function strangeLinks(...texts: string[]): string {
  const wrong = texts.map((one) => one.trim()).filter((one) => one && !addressOf(one));
  return wrong.length ? `${wrong.map((one) => `“${one}” is not a web address.`).join(' ')} A web address looks like https://example.com/something.` : '';
}
