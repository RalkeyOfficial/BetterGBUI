import type { Page } from '../../api/lists';
import type { Post } from '../../api/post';
import { type Todo, todoList } from '../../api/postLists';
import { keys } from '../../queries/keys';
import { useFirstPage } from '../browse/useList';
import type { Loaded } from '../browse/useLoad';

/** What is still to do, for the tabs and the overview. */
export const useOpenTodos = (post: Post): Loaded<Page<Todo>> => useFirstPage(() => [...keys.post(post.model, post.id), 'open todos'], () => todoList(post.model, post.id, false), () => post.todos > 0);
