/** What GameBanana allows on each side of the colon. */
const MOST = 25;

/** What someone typed as a tag, the way GameBanana has it: "Title: Value" or only a value. `why` says what is wrong with it. */
export function tagOf(text: string): { tag: string; why: string } {
  const at = text.indexOf(': ');
  const title = text.slice(0, Math.max(at, 0)).trim();
  const value = text.slice(at < 0 ? 0 : at + 2).trim();
  const why =
    title.length > MOST ? `The title, before the colon, has ${title.length} letters and can have ${MOST}.`
    : value.length <= MOST ? ''
    : title ? `What comes after the colon has ${value.length} letters and can have ${MOST}.`
    : `This has ${value.length} letters, and a tag can have ${MOST}. Only with a title, such as "Software Used: Blender", both sides can have ${MOST}.`;
  return { tag: [title, value].filter(Boolean).join(': '), why };
}
