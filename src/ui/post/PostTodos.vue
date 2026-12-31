<script setup lang="ts">
import { computed } from 'vue';
import { todoList } from '../../api/postLists';
import { sectionOf } from '../../nav/sections';
import { original } from '../../origin';
import { keys } from '../../queries/keys';
import MoreBelow from '../browse/MoreBelow.vue';
import { useList } from '../browse/useList';
import Icon from '../Icon.vue';
import { has, usePost } from './context';
import TodoItem from './TodoItem.vue';

const { post, rights } = usePost();
const list = useList(() => [...keys.post(post.model, post.id), 'todos'], () => todoList(post.model, post.id));
const todos = computed(() => [...list.items.value].sort((a, b) => Number(a.done) - Number(b.done)));
</script>

<template>
  <div class="log-page">
    <p v-if="has(rights, 'Todo_Add')" class="log-acts">
      <a class="btn" :href="original(`/${sectionOf(post.model).slug}/todos/${post.id}`)"><Icon name="list-checks" />Add or change todos</a>
      <span class="muted">Subscribers get a notification when you complete one.</span>
    </p>
    <ul><TodoItem v-for="todo in todos" :key="todo.key" :todo="todo" /></ul>
    <p v-if="list.state.value === 'done' && !todos.length" class="nothing">Nothing is planned.</p>
    <MoreBelow :list="list" what="todos" />
  </div>
</template>
