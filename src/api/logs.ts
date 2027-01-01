import { apiGet, apiSend } from './client';
import { count, text } from './entries';
import { type Todo, toTodo, toUpdate, type Update } from './postLists';

// The updates and todos of a post. What is sent here is seen by others.
// A change sends the whole record back, as GameBanana's own page does, with only what was changed replaced.

export const CHANGES = ['Addition', 'Improvement', 'Bugfix', 'Removal', 'Adjustment', 'Amendment', 'Feature', 'Optimization', 'Overhaul', 'Refactor', 'Suggestion', 'Tweak'] as const;
export interface Change {
  kind: string;
  text: string;
}
export interface UpdateForm {
  title: string;
  version: string;
  changes: Change[];
  /** HTML. */
  text: string;
  files: number[];
  significant: boolean;
}
export const emptyUpdate = (): UpdateForm => ({ title: '', version: '', changes: [], text: '', files: [], significant: true });

/** Nothing is cleaned or decoded, so what is not changed goes back as it was. */
export function formOf(update: Update): UpdateForm {
  const raw = update.raw as any;
  return {
    title: raw._sName ?? '',
    version: raw._sVersion ?? '',
    changes: (raw._aChangeLog ?? []).map((c: any) => ({ kind: c.cat ?? '', text: c.text ?? '' })),
    text: raw._sText ?? '',
    files: [...(raw._aFileRowIds ?? [])],
    significant: raw._bIsSignificant === true,
  };
}

/** The files of an update, also those that are no longer on the post, and `more`. */
export function filesOf(update: Update, more: number[] = []): { id: number; name: string }[] {
  const { _aFiles } = update.raw as any;
  const known: any[] = Array.isArray(_aFiles) ? _aFiles : [];
  return [...new Set([...formOf(update).files, ...more])].map((id) => ({ id, name: text(known.find((f) => f?._idRow === id)?._sFile) || `File ${id}` }));
}

/** What is empty is only sent when it was there before. GameBanana shows an update with an empty title without a name. */
function bodyOf(form: UpdateForm, raw: object = {}): object {
  const words = { _sName: form.title, _sVersion: form.version, _sText: form.text };
  return {
    ...raw,
    ...Object.fromEntries(Object.entries(words).filter(([name, value]) => value || name in raw)),
    _aChangeLog: form.changes.filter((c) => c.text.trim()).map((c) => ({ text: c.text, cat: c.kind })),
    _aFileRowIds: form.files,
    _bIsSignificant: form.significant,
  };
}

export async function addUpdate(model: string, id: number, form: UpdateForm): Promise<void> {
  await apiSend('POST', `${model}/${id}/Update`, bodyOf(form));
}
export async function editUpdate(update: Update, form: UpdateForm): Promise<Update> {
  const sent = bodyOf(form, update.raw);
  const answer = await apiSend<any>('PATCH', `Update/${update.key}`, sent);
  return toUpdate({ ...sent, ...answer?._aUpdate })!;
}

/** The kinds of posts with files. */
export const WITH_FILES = ['Mod', 'Tool', 'Wip', 'Sound', 'Spray', 'Model'];
/** Those with a version of their own, next to that of their updates. */
export const WITH_VERSION = ['Mod', 'App'];
export interface FileChoice {
  id: number;
  name: string;
  version: string;
  archived: boolean;
  added: number;
}
export async function loadFileChoices(model: string, id: number, signal?: AbortSignal): Promise<FileChoice[]> {
  const answer = await apiGet<any>(`${model}/${id}/Files`, { signal });
  return (Array.isArray(answer) ? answer : [])
    .map((f) => ({ id: count(f?._idRow), name: text(f?._sFile), version: text(f?._sVersion), archived: f?._bIsArchived === true, added: count(f?._tsDateAdded) }))
    .filter((f) => f.id);
}

export interface TodoForm {
  text: string;
  level: number;
  percent: number;
  deadline: string;
  color: string;
  sticky: boolean;
}
/** From 1 to 3. */
export const PRIORITIES = ['Low', 'Normal', 'High'];

/** Its text is not cleaned, so what looks like a tag stays in it. */
export const formOfTodo = ({ raw, level, percent, deadline, color, sticky }: Todo): TodoForm => ({ text: (raw as any)._sText ?? '', level, percent, deadline, color, sticky });

export async function addTodo(model: string, id: number, said: string, level: number): Promise<void> {
  await apiSend('POST', `${model}/${id}/Todo/Add`, { _nCompletion: 0, _nPriority: level, _sText: said });
}
/** `plus` is the unlock Todos+. Without it, what comes with it is not sent. */
export async function editTodo(todo: Todo, form: TodoForm, plus: boolean): Promise<Todo> {
  const { _sColor, _dsDeadline, _bIsSticky, ...others } = todo.raw as any;
  // A color or deadline can read differently from what GameBanana gave, so it is only replaced when changed.
  const sent = {
    ...(plus ? todo.raw : others),
    _sText: form.text,
    _nPriority: form.level,
    _nCompletion: form.percent,
    ...(plus && { _bIsSticky: form.sticky }),
    ...(plus && form.color !== todo.color && { _sColor: form.color }),
    ...(plus && form.deadline !== todo.deadline && { _dsDeadline: form.deadline }),
  };
  const answer = await apiSend<any>('PATCH', `Todo/${todo.key}`, sent);
  // What was not sent stays as it was.
  return toTodo({ ...todo.raw, ...sent, _sPriority: PRIORITIES[form.level - 1], ...answer })!;
}
export async function toggleTodo(todo: Todo): Promise<Todo> {
  const answer = await apiSend<any>('PATCH', `Todo/${todo.key}/Toggle`);
  return toTodo({ ...todo.raw, _bIsComplete: !todo.done, ...answer })!;
}
export async function removeTodo(todo: Todo): Promise<void> {
  await apiSend('DELETE', `Todo/${todo.key}`);
}
