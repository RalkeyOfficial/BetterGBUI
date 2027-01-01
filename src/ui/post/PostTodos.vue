<script setup lang="ts">
import { computed, useTemplateRef } from 'vue';
import { type Todo, todoList } from '../../api/postLists';
import { keys } from '../../queries/keys';
import MoreBelow from '../browse/MoreBelow.vue';
import { useList } from '../browse/useList';
import { has, usePost } from './context';
import { useRowFocus } from './focus';
import TodoEdit from './TodoEdit.vue';
import TodoNew from './TodoNew.vue';
import TodoRow from './TodoRow.vue';
import { changesOf, placeOf, startChange, stateOf } from './todoState';

const { post, rights } = usePost();
const list = useList(() => [...keys.post(post.model, post.id), 'todos'], () => todoList(post.model, post.id));

/** Those someone is changing keep their place, as they were when that began, whatever the list says meanwhile. */
const changes = changesOf(placeOf(post));
const todos = computed(() => {
  const now = list.items.value.map((todo) => changes.get(todo.key)?.todo ?? todo);
  const gone = [...changes.values()].map(({ todo }) => todo).filter((todo) => !now.includes(todo));
  return [...now, ...gone].sort((a, b) => Number(b.sticky) - Number(a.sticky) || b.level - a.level);
});
const groups = computed(() => [
  { name: 'open', todos: todos.value.filter((todo) => !todo.done) },
  { name: 'done', todos: todos.value.filter((todo) => todo.done) },
]);

const root = useTemplateRef('root');
const follow = useRowFocus(root, () => groups.value);
function open(todo: Todo): void {
  stateOf(`Todo/${todo.key}`).failed = '';
  changes.set(todo.key, startChange(todo));
  follow(todo.key, '.todo-form input');
}
</script>

<template>
  <div ref="root" class="log-page">
    <TodoNew v-if="has(rights, 'Todo_Add')" :list="list" />
    <template v-for="group in groups" :key="group.name">
      <template v-if="group.todos.length">
        <h2 v-if="group.name === 'done'" class="todo-head">Done</h2>
        <ul>
          <template v-for="todo in group.todos" :key="todo.key">
            <TodoEdit v-if="changes.has(todo.key)" :data-row="todo.key" :change="changes.get(todo.key)!" :list="list" @follow="(part, until) => follow(todo.key, part, until)" />
            <TodoRow v-else :data-row="todo.key" :todo="todo" :list="list" @change="open(todo)" @follow="(part, until) => follow(todo.key, part, until)" />
          </template>
        </ul>
      </template>
    </template>
    <p v-if="list.state.value === 'done' && !todos.length" class="nothing">Nothing is planned.</p>
    <MoreBelow :list="list" what="todos" />
  </div>
</template>
