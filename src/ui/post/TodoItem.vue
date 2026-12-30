<script setup lang="ts">
import type { Todo } from '../../api/postLists';
import Icon from '../Icon.vue';

defineProps<{ todo: Todo }>();
</script>

<template>
  <li class="task" :class="{ done: todo.done }">
    <Icon :name="todo.done ? 'circle-check' : 'clock'" />
    <span>{{ todo.text }}</span>
    <small>{{ todo.done ? 'Done' : todo.percent ? `${todo.percent}%` : todo.priority === 'Normal' ? '' : todo.priority }}</small>
  </li>
</template>
