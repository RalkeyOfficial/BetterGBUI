<script setup lang="ts">
import { computed, nextTick, shallowReactive, useTemplateRef, watch } from 'vue';
import { type Todo, todoList } from '../../api/postLists';
import { keys } from '../../queries/keys';
import MoreBelow from '../browse/MoreBelow.vue';
import { useList } from '../browse/useList';
import { has, usePost } from './context';
import { unfocused } from './focus';
import TodoEdit from './TodoEdit.vue';
import TodoNew from './TodoNew.vue';
import TodoRow from './TodoRow.vue';

const { post, rights } = usePost();
const list = useList(() => [...keys.post(post.model, post.id), 'todos'], () => todoList(post.model, post.id));

/** Those someone is changing, as they were when that began. They keep their place, whatever the list says meanwhile. */
const changing = shallowReactive(new Map<number, Todo>());
const todos = computed(() => {
  const now = list.items.value.map((todo) => changing.get(todo.key) ?? todo);
  const gone = [...changing.values()].filter((todo) => !now.includes(todo));
  return [...now, ...gone].sort((a, b) => Number(b.sticky) - Number(a.sticky) || b.level - a.level);
});
const groups = computed(() => [
  { name: 'open', todos: todos.value.filter((todo) => !todo.done) },
  { name: 'done', todos: todos.value.filter((todo) => todo.done) },
]);

const root = useTemplateRef('root');
const rows = () => [...root.value!.querySelectorAll<HTMLElement>('[data-todo]')];
const focused = () => (root.value!.getRootNode() as ShadowRoot).activeElement as HTMLElement | null;
/** The part of a todo that gets the focus back when its row moved or was off for a moment. */
let held: { key: number; part: string; at: number; still: boolean } | null = null;
function refocus(): void {
  // Someone who went elsewhere stays there.
  if (!held || !root.value || !unfocused(root.value)) return;
  const all = rows();
  const row = all.find(({ dataset }) => dataset.todo === String(held!.key));
  const to = row ? row.querySelector<HTMLElement>(held.part) : (all[Math.min(held.at, all.length - 1)] ?? root.value).querySelector<HTMLElement>('input, button');
  to?.focus({ preventScroll: held.still });
}
async function follow(key: number, part: string, until: Promise<unknown>): Promise<void> {
  // Only the keyboard takes the page along.
  const mine = { key, part, at: rows().findIndex(({ dataset }) => dataset.todo === String(key)), still: !focused()?.matches(':focus-visible') };
  held = mine;
  await until;
  await nextTick();
  if (held !== mine) return;
  refocus();
  held = null;
}
/** What moves to another place loses the focus, also while someone types in it. */
let before: HTMLElement | null = null;
watch(groups, () => (before = focused()));
watch(groups, () => {
  if (before?.isConnected && unfocused(before)) before.focus({ preventScroll: true });
  refocus();
}, { flush: 'post' });
</script>

<template>
  <div ref="root" class="log-page">
    <TodoNew v-if="has(rights, 'Todo_Add')" :list="list" />
    <template v-for="group in groups" :key="group.name">
      <template v-if="group.todos.length">
        <h2 v-if="group.name === 'done'" class="todo-head">Done</h2>
        <ul>
          <template v-for="todo in group.todos" :key="todo.key">
            <TodoEdit v-if="changing.has(todo.key)" :data-todo="todo.key" :todo="todo" :list="list" @close="changing.delete(todo.key)" @follow="(part, until) => follow(todo.key, part, until)" />
            <TodoRow v-else :data-todo="todo.key" :todo="todo" :list="list" @change="changing.set(todo.key, todo)" @follow="(part, until) => follow(todo.key, part, until)" />
          </template>
        </ul>
      </template>
    </template>
    <p v-if="list.state.value === 'done' && !todos.length" class="nothing">Nothing is planned.</p>
    <MoreBelow :list="list" what="todos" />
  </div>
</template>
