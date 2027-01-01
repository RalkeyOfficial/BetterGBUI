<script setup lang="ts">
import { computed } from 'vue';
import type { Todo } from '../../api/postLists';
import { dateOf } from '../format';
import Icon from '../Icon.vue';

const props = defineProps<{ todo: Todo }>();
const deadline = computed(() => dateOf(props.todo.deadline));
const percent = computed(() => (props.todo.done ? 0 : props.todo.percent));
const level = computed(() => (props.todo.done || props.todo.priority === 'Normal' ? '' : props.todo.priority));
</script>

<template>
  <li class="todo-item" :class="{ 'todo-done': todo.done, 'todo-colored': todo.color }" :style="{ borderLeftColor: todo.color }">
    <slot name="box"><Icon :name="todo.done ? 'circle-check' : 'clock'" /></slot>
    <span class="todo-text">{{ todo.text }}<small v-if="deadline">Before {{ deadline }}</small></span>
    <span v-if="percent || todo.sticky || level" class="todo-marks">
      <span v-if="percent" class="todo-bar" role="img" :title="`${percent}%`"><i :style="{ width: `${percent}%` }" /></span>
      <small v-if="todo.sticky">At the top</small>
      <small v-if="level" class="todo-level" :class="{ 'todo-high': todo.level === 3 }">{{ level }}</small>
    </span>
    <slot />
  </li>
</template>
