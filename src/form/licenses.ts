import type { PublicPath } from 'wxt/browser';
import type { Right } from './values';

export interface License {
  id: string;
  name: string;
  about: string;
  /** In the order of the checklist: on other sites, changed on GameBanana and elsewhere, parts of it on GameBanana and elsewhere, for money, in adult content. None for a text of one's own. */
  rights: Right[];
  /** With `{name}` and `{year}` to fill in. `null` when it is long and stands in a file of `public/licenses`. */
  text: string | null;
}

const MIT = `MIT License

Copyright (c) {year} {name}

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;
const creativeCommons = (name: string, code: string) => `© {year} {name}. This work is licensed under a Creative Commons ${name} 4.0 International License.\n\nhttps://creativecommons.org/licenses/${code}/4.0/`;
const ASK = '© {year} {name}. All rights reserved.\n\nYou may download and use this. Ask me before you share, change or reuse any of it.';

const ANSWERS: Record<string, Right> = { y: 'yes', n: 'no', a: 'ask', s: 'only_if_same' };
const license = (id: string, name: string, about: string, rights: string, text: string | null): License => ({ id, name, about, rights: [...rights].map((one) => ANSWERS[one]!), text });

export const LICENSES: [group: string, licenses: License[]][] = [
  ['Art, models and sounds', [
    license('by', 'CC BY 4.0', 'Others may do anything with it, as long as they name you.', 'yyyyyyy', creativeCommons('Attribution', 'by')),
    license('by-sa', 'CC BY-SA 4.0', 'Others may do anything with it, as long as they name you and give their version this license too.', 'yssssyy', creativeCommons('Attribution-ShareAlike', 'by-sa')),
    license('by-nc', 'CC BY-NC 4.0', 'Others may share and change it if they name you, but not earn money with it.', 'yyyyyny', creativeCommons('Attribution-NonCommercial', 'by-nc')),
    license('by-nc-sa', 'CC BY-NC-SA 4.0', 'Others may share and change it if they name you and give their version this license too, but not earn money with it.', 'yssssny', creativeCommons('Attribution-NonCommercial-ShareAlike', 'by-nc-sa')),
    license('by-nc-nd', 'CC BY-NC-ND 4.0', 'Others may share it as it is if they name you, but not change it or earn money with it.', 'yaaaana', creativeCommons('Attribution-NonCommercial-NoDerivatives', 'by-nc-nd')),
    license('cc0', 'CC0 1.0', 'Others may do anything with it, without naming you.', 'yyyyyyy', null),
  ]],
  ['Programs and scripts', [
    license('gpl3', 'GPL 3.0', 'Others may change and share it, as long as their version is GPL 3.0 too and comes with its source code.', 'yssssyy', null),
    license('gpl2', 'GPL 2.0', 'The older version of GPL 3.0. Mostly for work that builds on something with GPL 2.0.', 'yssssyy', null),
    license('agpl3', 'AGPL 3.0', 'Like GPL 3.0, and also for programs people only use over the internet.', 'yssssyy', null),
    license('mpl', 'MPL 2.0', 'Others may use it in anything, as long as the files they change or take from it stay MPL 2.0.', 'yssssyy', null),
    license('apache', 'Apache 2.0', 'Others may do anything with it, as long as they keep your notices and say what they changed.', 'yyyyyyy', null),
    license('mit', 'MIT', 'Others may do anything with it, as long as your name and this text stay with it.', 'yyyyyyy', MIT),
  ]],
  ['Something else', [
    license('ask', 'Ask me first', 'Others may only download and use it. For everything else they ask you.', 'aaaaana', ASK),
    license('own', 'Another license, or my own text', 'You write or paste it yourself, and answer the questions below it.', '', ''),
  ]],
];

export const licenseOf = (id: string): License | undefined => LICENSES.flatMap(([, licenses]) => licenses).find((one) => one.id === id);

const escape = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const toHtml = (text: string) => text.trim() && text.trim().split(/\r?\n\s*\n/).map((part) => `<p>${escape(part.trim()).replace(/\r?\n/g, '<br>')}</p>`).join('');

/** Whether the name of someone stands in the text. */
export const hasName = (id: string): boolean => licenseOf(id)?.text?.includes('{name}') ?? false;

async function readText(id: string): Promise<string> {
  const answer = await fetch(browser.runtime.getURL(`/licenses/${id}.txt` as PublicPath));
  if (!answer.ok) throw new Error(`The text of ${id} cannot be read.`);
  return answer.text();
}

/** The same as `licenseText`, without waiting. Null for a long one, which stands in a file. */
export function shortText(id: string, name: string, year: number): string | null {
  const text = licenseOf(id)?.text;
  return text == null ? null : toHtml(text.replace(/\{(name|year)\}/g, (_, what) => (what === 'name' ? name.trim() : String(year))));
}

/** The text that goes on the post, as HTML. Empty for a text of one's own, which is not ours to give. */
export async function licenseText(id: string, name: string, year: number): Promise<string> {
  if (!licenseOf(id)) throw new Error(`There is no license ${id}.`);
  return shortText(id, name, year) ?? toHtml(await readText(id));
}
