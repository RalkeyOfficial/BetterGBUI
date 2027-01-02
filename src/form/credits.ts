import type { Heading, Person, PostValues } from './values';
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

const newId = () => crypto.randomUUID().slice(0, 8);
export const newPerson = (more: Partial<Person> = {}): Person => ({ id: newId(), name: '', role: '', url: '', member: 0, me: false, ...more });
export const newHeading = (name = '', people: Person[] = [newPerson()]): Heading => ({ id: newId(), name, people });

/** The names of those whose work is in it, each once. */
export const others = (values: PostValues): string[] => [
  ...new Set(creditsIn(values).filter((one) => BY_OTHERS.includes(one.name)).flatMap((one) => one.people.map((person) => person.name)).filter(Boolean)),
];

/** Says who made it, and puts the user in the Key Authors or takes them out of the credits. Everyone else stays as they are. */
export function setWho(values: PostValues, who: 'me' | 'us' | 'them', me: { id: number; name: string }): void {
  const { credits } = values;
  const isMe = (one: Person) => one.me || one.member === me.id;
  const hasMe = (one: Heading) => one.people.some(isMe);
  const isOwnName = ({ name }: Heading) => !HEADS.some(([head]) => head === name.trim());
  values.who = who;

  // Someone can have given the Key Authors another name.
  let makers = credits.find((one) => one.name.trim() === MAKERS) ?? credits.find((one) => isOwnName(one) && hasMe(one));
  if (!makers) {
    credits.unshift(newHeading(MAKERS, []));
    makers = credits[0]!;
  }

  if (who === 'them') for (const one of credits) one.people = one.people.filter((person) => !isMe(person));
  else {
    if (!hasMe(makers)) {
      const from = credits.find(hasMe)?.people;
      makers.people.unshift(...(from?.splice(from.findIndex(isMe), 1) ?? [newPerson({ member: me.id })]));
    }
    Object.assign(makers.people.find(isMe)!, { me: true, member: me.id, name: me.name });
  }
  if (who === 'me') makers.people = makers.people.filter(hasPerson);
  else if (makers.people.every((one) => one.me)) makers.people.push(newPerson());
}

/** Stands where a link was. A line never has one itself. */
const GAP = '\n';
/** Ends at a comma, because a list can be without spaces. */
const LINK = /(?:https?:\/\/|www\.)[^\s,;|<>"、，；。「」（）【】]+/i;
/** Without "www." only with something behind the name, because "Paint.NET" is a program. */
const BARE_LINK = /(?<![\w@.-])(?:[a-z0-9-]+\.)+[a-z]{2,}\/[^\s,;|<>"、，；。「」（）【】]*/;
/** Takes the first link out of a line. */
function withoutLink(line: string): { rest: string; url: string } {
  const text = line.replace(/\[([^[\]]+)\]\((https?:\/\/[^\s()]+)\)/i, '$1 $2');
  const found = LINK.exec(text) ?? BARE_LINK.exec(text);
  if (!found) return { rest: text, url: '' };
  let link = found[0];
  // What ends a sentence or closes a bracket around the link.
  while (/[.:!?'*\]]$/.test(link) || (link.endsWith(')') && link.split(')').length > link.split('(').length)) link = link.slice(0, -1);
  const url = /^https?:/i.test(link) ? link : `https://${link}`;
  if (!URL.canParse(url)) return { rest: text, url: '' };
  const rest = text.slice(0, found.index) + GAP + text.slice(found.index + link.length);
  // Empty brackets, and one of the separators on both sides, are of no use without it.
  return { rest: rest.replace(/[([<（【] ?\n[ .]?[)\]>）】]/, GAP).replace(/([,，、;；]|\s[-–—]) ?\n ?(?:[,，、;；]|[-–—](?=\s))/, '$1 '), url };
}

const TAB = /\t/;
const SEMICOLON = /[;；]/;
/** Without spaces around it, a short one belongs to a name. */
const DASH = /\s[-–―－]+\s|—/;
const COMMA = /[,，、]/;
const ANY = new RegExp([TAB, SEMICOLON, DASH, COMMA].map((one) => one.source).join('|'));

/** One without a space behind it, unless it stands at both ends of a name. */
const TIGHT_BULLET = /^([-*+])(?=\p{L})(?!.*\1$)/u;
const BULLET = /^(?:[•◦▪●∙·・]|(?:[-–—*+]|\d{1,3}[.)])(?=\s))\s*/;
/** Without what is left of separators at both ends. */
const strip = (text: string) => text.replace(/^(?:[\s,，、;；:]|[-–—―－.]+(?=\s|$))+/, '').replace(/(?:[\s,，、;；:]|(?<=\s)[-–—―－.]+)+$/, '');
const inOneLine = (text: string) => strip(text).replace(/\s+/g, (gap) => (gap.includes('\t') ? ', ' : ' '));

/** People in a pasted list, one on each line, as "name, what they made, link". What is not clear stays in the name. */
export function readPeople(text: string): Person[] {
  const lines = text
    .split(/\r\n|\r|\n/)
    .map((line) => withoutLink(line.trim().replace(BULLET, '')))
    .map(({ rest, url }) => ({ rest: strip(rest), url }))
    .filter(({ rest, url }) => rest || url);
  // What is on every line is what separates, so that a comma can be part of a name.
  const shared = [SEMICOLON, DASH].find((one) => lines.every(({ rest }) => one.test(rest)));
  return lines.map(({ rest, url }) => {
    const at = [TAB, shared ?? ANY, /\n/].map((one) => one.exec(rest)).find(Boolean);
    const name = inOneLine(at ? rest.slice(0, at.index) : rest).replace(TIGHT_BULLET, '');
    return newPerson({ name: name || url, role: at ? inOneLine(rest.slice(at.index + at[0].length)) : '', url });
  });
}
