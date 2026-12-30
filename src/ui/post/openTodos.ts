import type { Page } from '../../api/lists';
import type { Post } from '../../api/post';
import { type Todo, todoList } from '../../api/postLists';

const asked = new WeakMap<Post, Promise<Page<Todo>>>();

/** What is still to do. The tabs and the overview both need it, so it is asked for once. */
export function openTodos(post: Post): Promise<Page<Todo>> {
  let answer = asked.get(post);
  if (!answer) {
    answer = todoList(post.model, post.id, false)(1);
    answer.catch(() => asked.delete(post));
    asked.set(post, answer);
  }
  return answer;
}
