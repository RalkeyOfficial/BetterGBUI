<script setup lang="ts">
import { computed, onBeforeUnmount, shallowReactive, useTemplateRef, watch } from 'vue';
import { type Todo, todoList } from '../../api/postLists';
import { askAgain, askFirst } from '../../queries/changes';
import { keys } from '../../queries/keys';
import { account } from '../account';
import MoreBelow from '../browse/MoreBelow.vue';
import { useList } from '../browse/useList';
import { has, isMember, may, usePost } from './context';
import { useRowFocus } from './focus';
import TodoEdit from './TodoEdit.vue';
import TodoNew from './TodoNew.vue';
import TodoRow from './TodoRow.vue';
import { changesOf, placeOf, placeOfTodo, startChange, stateOf } from './todoState';

const { post, rights } = usePost();
const listKey = [...keys.post(post.model, post.id), 'todos'];
const list = useList(() => listKey, () => todoList(post.model, post.id));

/** Those someone is changing keep their place, as they were when that began, whatever the list says meanwhile. */
const changes = computed(() => changesOf(placeOf(post)));
const todos = computed(() => {
  const now = list.items.value.map((todo) => changes.value.get(todo.key)?.todo ?? todo);
  const gone = [...changes.value.values()].map(({ todo }) => todo).filter((todo) => !now.includes(todo));
  return [...now, ...gone].sort((a, b) => Number(b.sticky) - Number(a.sticky) || b.level - a.level);
});
const groups = computed(() => [
  { name: 'open', todos: todos.value.filter((todo) => !todo.done) },
  { name: 'done', todos: todos.value.filter((todo) => todo.done) },
]);

const root = useTemplateRef('root');
const follow = useRowFocus(root, () => groups.value);
/** Those whose form opens in a moment. */
const opening = shallowReactive(new Set<number>());
onBeforeUnmount(() => opening.clear());
watch(() => account.value?.id, (_, before) => {
  if (!before) return;
  opening.clear();
  // What the next one may do is different.
  askAgain([listKey]);
});
async function open({ key }: Todo): Promise<void> {
  opening.add(key);
  await askFirst(listKey);
  const now = list.items.value.find((todo) => todo.key === key);
  // It can be gone, and so can the one who wanted to change it.
  if (!opening.delete(key) || !now?.mayEdit) return;
  stateOf(placeOfTodo(now)).failed = '';
  changes.value.set(key, startChange(now));
}
</script>

<template>
  <!-- Another account gets its own. -->
  <div ref="root" :key="account?.id ?? 0" class="log-page">
    <TodoNew v-if="has(rights, 'Todo_Add')" :list="list" />
    <template v-for="group in groups" :key="group.name">
      <template v-if="group.todos.length">
        <h2 v-if="group.name === 'done'" class="todo-head">Done</h2>
        <ul>
          <template v-for="todo in group.todos" :key="todo.key">
            <TodoEdit v-if="changes.has(todo.key)" :data-row="todo.key" :change="changes.get(todo.key)!" :list="list" @follow="(part, until) => follow(todo.key, part, until)" />
            <TodoRow v-else :data-row="todo.key" :todo="todo" :list="list" :opening="opening.has(todo.key)" @change="follow(todo.key, '.todo-form input', open(todo))" @follow="(part, until) => follow(todo.key, part, until)" />
          </template>
        </ul>
      </template>
    </template>
    <p v-if="list.state.value === 'done' && !todos.length && !(isMember && may(rights, 'Todo_Add'))" class="nothing">Nothing is planned.</p>
    <MoreBelow :list="list" what="todos" />
  </div>
</template>
