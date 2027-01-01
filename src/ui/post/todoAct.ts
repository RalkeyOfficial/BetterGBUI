import { computed, type Ref, ref } from 'vue';
import { removeTodo } from '../../api/logs';
import type { Todo } from '../../api/postLists';
import { askAgain } from '../../queries/changes';
import { keys } from '../../queries/keys';
import type { List } from '../browse/useList';
import { usePost } from './context';
import { refused, useAct } from './useAct';

export interface TodoAct {
  busy: Readonly<Ref<boolean>>;
  failed: Readonly<Ref<string>>;
  /** Tells whether it worked, once the list is as it is on GameBanana again. */
  run(act: () => Promise<void>): Promise<boolean>;
  /** To give to `run`. */
  remove(todo: Todo): Promise<void>;
}

/** A change of the todos of this post, one at a time. */
export function useTodoAct(list: List<Todo>): TodoAct {
  const { post, change } = usePost();
  const all = keys.post(post.model, post.id);
  let next: () => Promise<void>;
  let unclear = false;
  const checking = ref(false);
  const sending = useAct(async () => {
    try {
      await next();
    } catch (error) {
      unclear = !refused(error);
      throw error;
    }
  }, () => [all]);
  const busy = computed(() => sending.busy.value || checking.value);

  async function run(act: () => Promise<void>): Promise<boolean> {
    if (busy.value) return false;
    next = act;
    unclear = false;
    const worked = await sending.run();
    if (!worked && !unclear) return false;
    // It may have worked, which only the post itself can tell.
    checking.value = !worked;
    await askAgain(worked ? [[...all, 'todos'], [...all, 'open todos']] : [all]);
    // What is on screen follows a moment later.
    await new Promise((done) => setTimeout(done));
    if (!worked) checking.value = false;
    return worked;
  }
  async function remove(todo: Todo): Promise<void> {
    await removeTodo(todo);
    list.drop(todo.key);
    change({ todos: Math.max(0, post.todos - 1) });
  }
  return { busy, failed: sending.failed, run, remove };
}
