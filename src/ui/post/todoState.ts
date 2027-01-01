import { reactive, shallowReactive } from 'vue';
import { formOfTodo, type TodoForm } from '../../api/logs';
import type { Todo } from '../../api/postLists';
import { account } from '../account';
import { type Draft, readDraft } from '../editor/draft';

// What goes on with todos. It belongs to the account and the todo and not to what shows it, so it is still there when someone went elsewhere and comes back.

/** Of one todo, or of the new one of a post. */
export interface TodoState {
  busy: boolean;
  /** Why it did not work, until the next try. */
  failed: string;
  /** What the box shows until it is known how it is on GameBanana. */
  ticked: boolean | null;
}
/** What someone fills in for a new one. */
export interface NewTodo {
  text: string;
  level: number;
  /** What was sent last, which is what the message above the field is about. */
  tried: string;
  /** What GameBanana can have, because no answer came. */
  sent: Draft['sent'];
}
/** A form someone has open. */
export interface TodoChange {
  /** As it was when the form opened. */
  todo: Todo;
  form: TodoForm;
  /** What was sent without an answer. GameBanana can have it, so putting it back is a change too. */
  unclear: (keyof TodoForm)[];
}

function keeper<T>(make: (place: string) => T): (place: string) => T {
  const all = new Map<string, T>();
  return (place) => {
    if (!all.has(place)) all.set(place, make(place));
    return all.get(place)!;
  };
}

export const stateOf = keeper((): TodoState => reactive({ busy: false, failed: '', ticked: null }));
export const newTodoOf = keeper((place): NewTodo => {
  const draft = readDraft(place);
  return reactive({ text: draft?.text ?? '', level: 2, tried: '', sent: draft?.sent ?? null });
});
/** The open forms of a post, by the number of the todo. */
export const changesOf = keeper((): Map<number, TodoChange> => shallowReactive(new Map()));

/** For who is there now, so ask for it before anything is sent. */
export const placeOf = (post: { model: string; id: number }): string => `todo/${account.value?.id}/${post.model}/${post.id}`;
export const placeOfTodo = ({ key }: Todo): string => `todo/${account.value?.id}/${key}`;
export const startChange = (todo: Todo): TodoChange => ({ todo, form: reactive(formOfTodo(todo)), unclear: [] });
