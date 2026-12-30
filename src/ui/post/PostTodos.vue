<script setup lang="ts">
import { computed } from 'vue';
import { todoList } from '../../api/postLists';
import MoreBelow from '../browse/MoreBelow.vue';
import { useList } from '../browse/useList';
import { usePost } from './context';
import TodoItem from './TodoItem.vue';

const { post } = usePost();
const list = useList(() => post.key, () => todoList(post.model, post.id));
const todos = computed(() => [...list.items.value].sort((a, b) => Number(a.done) - Number(b.done)));
</script>

<template>
  <div class="log-page">
    <ul><TodoItem v-for="todo in todos" :key="todo.key" :todo="todo" /></ul>
    <p v-if="list.state.value === 'done' && !todos.length" class="nothing">Nothing is planned.</p>
    <MoreBelow :list="list" what="todos" />
  </div>
</template>
