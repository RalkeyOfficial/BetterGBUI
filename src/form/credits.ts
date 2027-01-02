import type { Heading, Person, PostValues } from './values';
import { newId } from './values';
import { creditsIn, hasPerson } from './write';

// The credits of a post: who is in them, and reading a pasted list.

/** The headings we suggest, and who they are for. */
export const HEADS: [name: string, about: string][] = [
  ['Key Authors', 'Who made it'],
  ['Original Authors', 'Whose work yours is based on'],
  ['Contributors', 'People who helped'],
  ['Included Work', 'Things by others that are in it, such as programs, art or sounds'],
  ['Special Thanks', 'Anyone else you want to thank'],
];
const MAKERS = 'Key Authors';
/** The headings for work of others that is in it. */
export const BY_OTHERS = ['Original Authors', 'Included Work'];

export const newPerson = (more: Partial<Person> = {}): Person => ({ id: newId(), name: '', role: '', url: '', member: 0, me: false, ...more });
export const newHeading = (name = '', people: Person[] = [newPerson()]): Heading => ({ id: newId(), name, people });

/** Whether this is the user, with the number of their account. */
export const isMe = (one: Person, account: number): boolean => one.me || (account > 0 && one.member === account);
/** The names of those whose work is in it, each once. The user is nobody else. */
export const others = (values: PostValues, account: number): string[] => {
  const people = creditsIn(values).filter((one) => BY_OTHERS.includes(one.name)).flatMap((one) => one.people);
  return [...new Set(people.filter((one) => one.name && !isMe(one, account)).map(({ name }) => name))];
};

/** The heading of who made it, which someone can have given another name. */
const makersIn = (credits: Heading[], account: number): Heading | undefined =>
  credits.find((one) => one.name.trim() === MAKERS) ?? credits.find((one) => !HEADS.some(([head]) => head === one.name.trim()) && one.people.some((person) => isMe(person, account)));
/** Whether anyone else made it with the user, or is credited for something else. */
export function whoElse({ credits }: PostValues, account: number): { made: boolean; credited: boolean } {
  const makers = makersIn(credits, account);
  const hasOthers = (all: Heading[]) => all.some(({ people }) => people.some((one) => hasPerson(one) && !isMe(one, account)));
  return { made: hasOthers(makers ? [makers] : []), credited: hasOthers(credits.filter((one) => one !== makers)) };
}

interface Place { heading: { id: string; name: string; at: number }; at: number; person: Person }
/** The rows of the user that were taken out, by the id of each heading that was there then. They are not in the values, so they are not sent or kept with a draft. */
const taken = new Map<string, Place[]>();

function takeOut(credits: Heading[], isMe: (one: Person) => boolean): void {
  const mine = credits.flatMap(({ id, name, people }, i) => people.flatMap((one, at) => (isMe(one) ? [{ heading: { id, name, at: i }, at, person: { ...one } }] : [])));
  if (!mine.length) return;
  for (const one of credits) {
    one.people = one.people.filter((person) => !isMe(person));
    taken.set(one.id, mine);
  }
}
/** Puts them back where they were. A heading that was removed meanwhile comes back with them, unless there is one with its name. Tells whether there were any. */
function putBack(credits: Heading[]): boolean {
  const mine = credits.map((one) => taken.get(one.id)).find((one) => one?.length)?.splice(0) ?? [];
  for (const { heading, at, person } of mine) {
    const name = heading.name.trim();
    let to = credits.find((one) => one.id === heading.id) ?? credits.find((one) => name && one.name.trim() === name);
    if (!to) {
      credits.splice(heading.at, 0, { id: heading.id, name: heading.name, people: [] });
      to = credits.find((one) => one.id === heading.id)!;
    }
    to.people.splice(at, 0, person);
  }
  return mine.length > 0;
}
/** For a user who is in the credits again by hand. */
export const forgetMe = ({ credits }: PostValues): void => credits.forEach(({ id }) => taken.get(id)?.splice(0));

/** Says who made it, and puts the user in the Key Authors or takes them out of the credits. Without a name in `me`, which has to be loaded, the one they have there stays. What they typed in their own rows comes back with them. Everyone else stays as they are. */
export function setWho(values: PostValues, who: 'me' | 'us' | 'them', me: { id: number; name: string }): void {
  const { credits } = values;
  const isMine = (one: Person) => isMe(one, me.id);
  const hasMe = (one: Heading) => one.people.some(isMine);
  values.who = who;
  // Someone who is in the credits again already stays as they are now.
  if (credits.some(hasMe)) forgetMe(values);
  const isBack = who !== 'them' && !credits.some(hasMe) && putBack(credits);

  let makers = makersIn(credits, me.id);
  if (!makers) {
    credits.unshift(newHeading(MAKERS, []));
    makers = credits[0]!;
  }

  if (who === 'them') takeOut(credits, isMine);
  else {
    if (!isBack && !hasMe(makers)) {
      const from = credits.find(hasMe)?.people;
      makers.people.unshift(...(from?.splice(from.findIndex(isMine), 1) ?? [newPerson({ me: true })]));
    }
    for (const one of credits.flatMap(({ people }) => people).filter(isMine)) Object.assign(one, { me: true, member: me.id, name: me.name || one.name });
  }
  if (who === 'me') makers.people = makers.people.filter(hasPerson);
  else if (makers.people.every((one) => one.me)) makers.people.push(newPerson());
}

const TAB = /\t/;
const PIPE = /\|/;
const SEMICOLON = /[;；]/;
/** Without spaces around it, a short one belongs to a name. */
const DASH = /\s[-–―－]+\s|—/;
const COMMA = /[,，、]/;
const either = (...all: RegExp[]) => all.map((one) => one.source).join('|');
const ANY = new RegExp(either(TAB, PIPE, SEMICOLON, DASH, COMMA));

/** Stands where a link was, and separates like a comma. A line never has one itself. */
const GAP = /\n/;
/** What a link can have. It ends at a comma, because a list can be without spaces. */
const IN_LINK = `[^\\s,;|<>"“”、，；。「」（）【】]`;
const LINK = new RegExp(`https?://${IN_LINK}+`, 'i');
/** Without "https://" only when it is all that stands between two separators or brackets, because "Paint.NET" and "v2.psd/png" are no links. What starts with "www." always is one. */
const BARE = `(?:[a-z0-9-]+\\.)+[a-z]{2,}/${IN_LINK}*`;
const BARE_LINK = new RegExp(either(
  new RegExp(`(?<![^\\s"'“‘([<（【:：,，、;；|—])www\\.[a-z0-9-]+\\.${IN_LINK}+`),
  new RegExp(`(?<=(?:^|${ANY.source})\\s*["'“‘]?)${BARE}(?=["'”’]?\\s*(?:$|${ANY.source}))`),
  new RegExp(`(?<=[([<（【]\\s*["'“‘]?)${BARE}(?=["'”’]?\\s*[)\\]>）】])`),
));
/** Quotes or brackets with nothing but a link in them. A quote with a space in between belongs to another word. */
const AROUND = /(["'])\n\.?\1|“ ?\n[ .]?”|‘ ?\n[ .]?’|\( ?\n[ .]?\)|\[ ?\n[ .]?\]|< ?\n[ .]?>|（ ?\n[ .]?）|【 ?\n[ .]?】/;
/** Takes the first link out of a line. */
function withoutLink(line: string): { rest: string; url: string } {
  const text = line.replace(/\[([^[\]]+)\]\((?=[^\s()]+\.[^\s()])((?:[^\s()]|\([^\s()]*\))+)\)/, '$1 ($2)');
  const found = LINK.exec(text) ?? BARE_LINK.exec(text);
  if (!found) return { rest: text, url: '' };
  let link = found[0];
  // What ends a sentence or closes a bracket around the link.
  while (/[.:!?'’*\]]$/.test(link) || (link.endsWith(')') && link.split(')').length > link.split('(').length)) link = link.slice(0, -1);
  const url = /^https?:/i.test(link) ? link : `https://${link}`;
  if (!URL.canParse(url)) return { rest: text, url: '' };
  const before = text.slice(0, found.index);
  const after = text.slice(found.index + link.length);
  let rest = `${before}\n${after}`;
  while (AROUND.test(rest)) rest = rest.replace(AROUND, '\n');
  // With other words in the same brackets, those stay together.
  if (/[([（【][^)\]）】]*\n/.test(rest)) return { rest: rest.replace(/\s*\n\s*/, ' ').replace(/ (?=[)\]）】])/, ''), url };
  return { rest: rest.replace(/([,，、;；|]|\s[-–—]+) ?\n ?(?:[,，、;；|]|[-–—]+(?=\s))/, '$1 '), url };
}

/** One without a space behind it, unless it stands at both ends of a name. */
const TIGHT_BULLET = /^([-*+])(?=\p{L})(?!.*\1$)/u;
const BULLET = /^(?:[•◦▪●∙·・]|(?:[-–—*+]|\d{1,3}[.)])(?=\s))\s*/;
/** Without what is left of separators at both ends. */
const strip = (text: string) => text.replace(/^(?:[\s,，、;；:|]|[-–—―－.]+(?=\s|$))+/, '').replace(/(?:[\s,，、;；:|]|(?<=\s)[-–—―－.]+)+$/, '');
const inOneLine = (text: string) => strip(text).replace(/\s+/g, (gap) => (gap.includes('\t') ? ', ' : ' '));

/** As long as the text, but without what stands in brackets, because nothing separates there. */
const outside = (text: string) => text.replace(/[([（【][^)\]）】]*[)\]）】]/g, (part) => '.'.repeat(part.length));

/** People in a pasted list, one on each line, as "name, what they made, link". What is not clear stays in the name. */
export function readPeople(text: string): Person[] {
  const lines = text
    .split(/\r\n|\r|\n/)
    .map((line) => withoutLink(line.trim().replace(BULLET, '')))
    .map(({ rest, url }) => ({ rest: strip(rest), url }))
    .filter(({ rest, url }) => rest || url);
  // What is on every line of a list separates, so that a comma can be part of a name. Otherwise it is what comes first.
  const shared = lines.length > 1 && [PIPE, SEMICOLON, DASH].find((one) => lines.every(({ rest }) => one.test(outside(rest))));
  return lines.map(({ rest, url }) => {
    const seen = outside(rest);
    const at = new RegExp(either(GAP, TAB.test(seen) ? TAB : shared || ANY)).exec(seen);
    const name = inOneLine(at ? rest.slice(0, at.index) : rest).replace(TIGHT_BULLET, '');
    return newPerson({ name: name || url, role: at ? inOneLine(rest.slice(at.index + at[0].length)) : '', url });
  });
}
