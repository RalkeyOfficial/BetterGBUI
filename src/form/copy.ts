import { plainText } from '../nav/html';

// GameBanana's form as plain data. Its names are 32 letters that say nothing, so each part is found by the id of its fieldset.

export interface FormField {
  name: string;
  kind: 'hidden' | 'text' | 'select' | 'many' | 'check' | 'radio';
  /** The first one chosen, where several can be. */
  value: string;
  /** The most letters, or 0 without a limit. */
  max: number;
  /** Value and label. */
  options: [string, string][];
}
export interface FormPart {
  /** The id of its fieldset, such as `Requirements`. */
  id: string;
  title: string;
  /** GameBanana's description, as plain text. */
  about: string;
  required: boolean;
  /** Needs an unlock, so it has no field. */
  locked: boolean;
  /** What all its names start with. */
  name: string;
  fields: FormField[];
  /** What its own page would send for it now. */
  sends: [string, string][];
}
export interface UploadLimits {
  /** `d` or `sdpid`. */
  token: string;
  slots: number;
  bytes: number;
  formats: string[];
  least: number;
  /** Only for pictures. */
  size?: { min: [number, number]; max: [number, number] };
}
export interface FormCopy {
  action: string;
  parts: FormPart[];
  /** Everything in the order of the page. `part` is null for what stands outside, such as the token. */
  sends: { part: string | null; entries: [string, string][] }[];
  pictures: UploadLimits | null;
  files: UploadLimits | null;
}

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const LIST = '_UploadedFiles';
const SIZES = { '': 1, K: 1e3, M: 1e6, G: 1e9 };

const text = (element: Element | null | undefined): string => (element?.textContent ?? '').replace(/\s+/g, ' ').trim();
const isTicked = (control: Control) => 'checked' in control && control.checked;
const isBox = (control: Control) => control.type === 'checkbox' || control.type === 'radio';
const controlsIn = (root: Element) => [...root.querySelectorAll<Control>('input, select, textarea')].filter((one) => one.name && !/^(file|submit|button|image|reset)$/.test(one.type));

/** Uploaded pictures or files of a part. They are sent as one value, which GameBanana's own button makes when it is clicked. */
const uploadedIn = (set: Element) => set.querySelector(`ul[id$="${LIST}"]`);
const nameOfList = (list: Element) => list.id.slice(0, -LIST.length);

function writeList(set: Element): void {
  const list = uploadedIn(set);
  const target = controlsIn(set).find((one) => list && one.id === nameOfList(list));
  if (!list || !target) return;
  const values = (root: Element) => controlsIn(root).filter((one) => !one.matches(':disabled') && (!isBox(one) || isTicked(one))).map(({ name, value }) => ({ name, value: value.replace(/\r?\n/g, '\r\n') }));
  target.value = JSON.stringify(list.classList.contains('AdvancedUploadedFiles') ? [...list.querySelectorAll('li')].map(values) : values(list));
}

function labelOf(control: Control, set: Element): string {
  return text(control.closest('label') ?? [...set.querySelectorAll('label')].find((one) => one.htmlFor && one.htmlFor === control.id));
}

function optionsOf(control: Control): [string, string][] {
  if ('options' in control) return [...control.options].map((one) => [one.value, text(one)]);
  // A choice of GameBanana is a list to click, which fills a hidden field.
  const list = control.type === 'hidden' ? control.closest('.AdvancedElement_Switch') : null;
  return [...(list?.querySelectorAll('li[data-value]') ?? [])].map((one) => [one.getAttribute('data-value')!, text(one)]);
}

function kindOf(control: Control): FormField['kind'] {
  if ('options' in control) return control.multiple ? 'many' : 'select';
  if (control.type === 'checkbox') return 'check';
  return control.type === 'radio' || control.type === 'hidden' ? control.type : 'text';
}

function fieldsOf(controls: Control[], set: Element): FormField[] {
  const fields: FormField[] = [];
  for (const control of controls) {
    const { name, value } = control;
    const kind = kindOf(control);
    if (!isBox(control)) {
      fields.push({ name, kind, value, max: Number(control.getAttribute('maxlength') ?? 0), options: optionsOf(control) });
      continue;
    }
    let field = fields.find((one) => one.name === name && one.kind === kind);
    if (!field) fields.push((field = { name, kind, value: '', max: 0, options: [] }));
    field.options.push([value, labelOf(control, set)]);
    if (isTicked(control)) field.value ||= value;
  }
  return fields;
}

/** What all of these start with, up to the first bracket. */
function sharedName(names: string[]): string {
  let shared = names[0] ?? '';
  for (const name of names) while (!name.startsWith(shared)) shared = shared.slice(0, -1);
  return shared.split('[')[0]!;
}

/** The name in the script that adds a row, for a part that has none yet. */
function nameInScripts(id: string, scripts: string[], taken: Set<string>): string {
  const row = new RegExp(`name="([^"[]+)[^"]*"(?:(?!name=")[^])*?#${id}\\b`, 'g');
  const names = scripts.flatMap((script) => [...script.matchAll(row)].map((found) => found[1]!));
  return names.find((name) => !taken.has(name)) ?? '';
}

function limitsOf(set: Element | undefined, part: FormPart | undefined, scripts: string[]): UploadLimits | null {
  if (!set || !part) return null;
  /** What stands in a script after something about the field for choosing files. */
  const after = (words: string) => {
    const start = `#${part.name}_FileInput").${words}`;
    const script = scripts.find((one) => one.includes(start));
    return script?.slice(script.indexOf(start) + start.length) ?? '';
  };
  const said = [...set.querySelectorAll('.InputRequirements li')].map(text);
  const read = (pattern: RegExp) => said.map((line) => pattern.exec(line)).find((found) => found) ?? null;

  const token = /^[^}]*?"(?:d|sdpid)":\s*"([^"]+)"/.exec(after('fileupload('))?.[1];
  const slots = /^\s*(\d+)/.exec(after('data("_nFileSlots",'))?.[1];
  const weight = read(/size[^:]*:\s*([\d.]+)\s*([kMG]?)B/i);
  const formats = read(/formats:\s*(.+)/i)?.[1];
  if (!token || !slots || !weight || !formats) return null;
  // One size means that it has to be exactly that.
  const size = read(/dimensions:\s*(\d+) x (\d+) px(?: to (\d+) x (\d+) px)?/i);
  return {
    token,
    slots: Number(slots),
    bytes: Math.round(Number(weight[1]) * SIZES[weight[2]!.toUpperCase() as keyof typeof SIZES]),
    formats: formats.split(',').map((one) => one.trim().toLowerCase()),
    least: Number(read(/Minimum[^:]*:\s*(\d+)/i)?.[1] ?? part.required),
    ...(size && { size: { min: [Number(size[1]), Number(size[2])], max: [Number(size[3] ?? size[1]), Number(size[4] ?? size[2])] } }),
  };
}

/** Reads the page of a form after its scripts are done. */
export function readCopy(page: Document): FormCopy {
  const form = page.querySelector<HTMLFormElement>('form.MainForm')!;
  const scripts = [...page.querySelectorAll('script:not([src])')].map((one) => one.textContent ?? '');
  const sets = [...form.querySelectorAll('fieldset[id]')].filter((one) => !one.parentElement!.closest('fieldset[id]'));
  sets.forEach(writeList);

  const all = [...new FormData(form)].map(([name, value]): [string, string] => [name, typeof value === 'string' ? value : value.name]);
  const sends: FormCopy['sends'] = [];
  let at = 0;
  for (const element of form.elements) {
    const part = sets.find((one) => one.contains(element))?.id ?? null;
    if (!sends.length || sends.at(-1)!.part !== part) sends.push({ part, entries: [] });
    const name = element.getAttribute('name');
    while (name && all[at]?.[0] === name) sends.at(-1)!.entries.push(all[at++]!);
  }
  // Sending less than GameBanana's own page would lose something.
  if (at !== all.length) throw new Error('A field of the form has no place.');

  const taken = new Set(controlsIn(form).map((one) => one.name.split('[')[0]!));
  const parts = sets.map((set): FormPart => {
    const list = uploadedIn(set);
    const controls = controlsIn(set).filter((one) => !list?.contains(one));
    return {
      id: set.id,
      title: text(set.querySelector('legend .Title')),
      about: plainText(set.querySelector('.InputHelp')?.innerHTML),
      required: set.classList.contains('RequiredInput'),
      locked: set.classList.contains('RestrictedInput'),
      name: sharedName(controls.map((one) => one.name)) || nameInScripts(set.id, scripts, taken),
      fields: fieldsOf(controls, set),
      sends: sends.filter((one) => one.part === set.id).flatMap((one) => one.entries),
    };
  });
  const limits = (id: string) => limitsOf(sets.find((one) => one.id === id), parts.find((one) => one.id === id), scripts);
  return { action: form.getAttribute('action') ?? '', parts, sends, pictures: limits('Screenshots'), files: limits('Files') };
}
