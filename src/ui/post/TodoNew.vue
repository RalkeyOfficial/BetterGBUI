<script setup lang="ts">
import { useTemplateRef, watch } from 'vue';
import { addTodo } from '../../api/logs';
import type { Todo } from '../../api/postLists';
import type { List } from '../browse/useList';
import { writeDraft } from '../editor/draft';
import Icon from '../Icon.vue';
import { usePost } from './context';
import { unfocused } from './focus';
import { useTodoAct } from './todoAct';
import TodoLevel from './TodoLevel.vue';
import { newTodoOf, placeOf, stateOf } from './todoState';

const props = defineProps<{ list: List<Todo> }>();
const { post, change } = usePost();
const place = placeOf(post);
const state = stateOf(place);
const { run } = useTodoAct(props.list, state);

const field = useTemplateRef('field');
const made = newTodoOf(place);
watch(() => made.text, (text) => writeDraft(place, { text, pictures: [] }), { flush: 'sync' });

function add(): void {
  field.value!.focus();
  const text = made.text.trim();
  if (!text) return;
  run(async () => {
    try {
      await addTodo(post.model, post.id, text, made.level);
      writeDraft(place, null);
      made.text = '';
      change({ todos: post.todos + 1 });
    } finally {
      if (field.value && unfocused(field.value)) field.value.focus();
    }
  });
}
</script>

<template>
  <form class="todo-new" @submit.prevent="add">
    <input ref="field" v-model="made.text" type="text" maxlength="200" placeholder="What do you want to do?" aria-label="What do you want to do?" :readonly="state.busy" />
    <TodoLevel v-model="made.level" />
    <button type="submit" class="btn main" :disabled="state.busy"><Icon name="plus" />Add</button>
    <p v-if="state.failed" role="alert" class="bad">{{ state.failed }}</p>
    <p class="muted">Subscribers get a notification when you complete one.</p>
  </form>
</template>
