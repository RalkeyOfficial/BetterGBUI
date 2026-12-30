<script setup lang="ts">
import { todoList } from '../../api/postLists';
import { viewHref } from '../../mode';
import PartFailed from '../browse/PartFailed.vue';
import { useLoad } from '../browse/useLoad';
import Icon from '../Icon.vue';
import { usePost } from './context';
import TodoItem from './TodoItem.vue';

const { post } = usePost();
const { data: todos, failed, retry } = useLoad(() => todoList(post.model, post.id, false)(1));
</script>

<template>
  <PartFailed v-if="failed" class="o5" what="What is still to do" @retry="retry" />
  <section v-else-if="todos?.items.length" class="o5">
    <h2>Still to do</h2>
    <ul><TodoItem v-for="todo in todos.items.slice(0, 5)" :key="todo.key" :todo="todo" /></ul>
    <a class="more-btn" :href="viewHref({ name: 'post', model: post.model, id: post.id, tab: 'todos' })"><Icon name="list-checks" />All {{ post.todos }} todos</a>
  </section>
</template>
