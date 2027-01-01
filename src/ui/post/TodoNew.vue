<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue';
import { addTodo } from '../../api/logs';
import type { Todo } from '../../api/postLists';
import type { List } from '../browse/useList';
import { writeDraft } from '../editor/draft';
import { longAgo, now } from '../format';
import Icon from '../Icon.vue';
import { usePost } from './context';
import { unfocused } from './focus';
import { useTodoAct } from './todoAct';
import TodoLevel from './TodoLevel.vue';
import { newTodoOf, placeOf, stateOf } from './todoState';
import { refused } from './useAct';

const props = defineProps<{ list: List<Todo> }>();
const { post, change } = usePost();
const place = placeOf(post);
const state = stateOf(place);
const { run } = useTodoAct(props.list, state);

const field = useTemplateRef('field');
const made = newTodoOf(place);
const keep = () => writeDraft(place, { text: made.text, pictures: [], sent: made.sent });
watch(() => made.text, keep, { flush: 'sync' });
/** They are about the text that was sent, so not about another one. */
const failed = computed(() => (made.text.trim() === made.tried ? state.failed : ''));
const unclear = computed(() => (!state.busy && made.text.trim() === made.sent?.text ? made.sent : null));

function add(): void {
  field.value!.focus();
  const text = made.text.trim();
  if (!text) return;
  run(async () => {
    const earlier = made.sent;
    made.tried = text;
    made.sent = { text, at: now() };
    keep();
    try {
      await addTodo(post.model, post.id, text, made.level);
      made.sent = null;
      made.text = '';
      change({ todos: post.todos + 1 });
    } catch (error) {
      // It says nothing about an earlier try without an answer.
      if (refused(error)) made.sent = earlier;
      throw error;
    } finally {
      keep();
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
    <p v-if="failed" role="alert" class="bad">{{ failed }}</p>
    <p v-else-if="unclear" role="status">This was on its way {{ longAgo(unclear.at) }}, without an answer. Look at the todos of this post before you add it again.</p>
    <p class="muted">Subscribers get a notification when you complete one.</p>
  </form>
</template>
