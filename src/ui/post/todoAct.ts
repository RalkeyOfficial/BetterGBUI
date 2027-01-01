import type { InfiniteData } from '@tanstack/vue-query';
import { removeTodo } from '../../api/logs';
import type { Page } from '../../api/lists';
import type { Todo } from '../../api/postLists';
import { askAgain, askWhileOld } from '../../queries/changes';
import { queryClient } from '../../queries/client';
import { keys } from '../../queries/keys';
import type { List } from '../browse/useList';
import { usePost } from './context';
import type { TodoState } from './todoState';
import { refused, useAct } from './useAct';

export type Outcome = 'worked' | 'refused' | 'unclear';
export interface TodoAct {
  /** Tells how it went, once the list is as it is on GameBanana again. */
  run(act: () => Promise<void>): Promise<Outcome>;
  /** To give to `run`. */
  remove(todo: Todo): Promise<void>;
  /** The newest that is known of it, also when nothing shows the list. */
  newest(todo: Todo): Todo | undefined;
}

/** Changes of the todos of this post. `state` is busy until the next one can be sent. */
export function useTodoAct(list: List<Todo>, state: TodoState): TodoAct {
  const { post, change } = usePost();
  const all = keys.post(post.model, post.id);
  const listKey = [...all, 'todos'];
  let next: () => Promise<void>;
  let unclear = false;
  const sending = useAct(async () => {
    try {
      await next();
    } catch (error) {
      unclear = !refused(error);
      throw error;
    }
  }, () => [all]);

  async function run(act: () => Promise<void>): Promise<Outcome> {
    if (state.busy) return 'refused';
    state.busy = true;
    state.failed = '';
    next = act;
    unclear = false;
    const worked = await sending.run();
    state.failed = sending.failed.value;
    if (worked) {
      state.busy = false;
      await askAgain([listKey, [...all, 'open todos']]);
    } else if (unclear) {
      // It may have worked, which only GameBanana can tell.
      await askAgain([all]);
      await askWhileOld(listKey);
    }
    // What is on screen follows a moment later.
    await new Promise((done) => setTimeout(done));
    if (worked) return 'worked';
    state.busy = false;
    return unclear ? 'unclear' : 'refused';
  }
  async function remove(todo: Todo): Promise<void> {
    await removeTodo(todo);
    list.drop(todo.key);
    change({ todos: Math.max(0, post.todos - 1) });
  }
  const newest = ({ key }: Todo) => queryClient.getQueryData<InfiniteData<Page<Todo>>>(listKey)?.pages.flatMap(({ items }) => items).find((todo) => todo.key === key);
  return { run, remove, newest };
}
