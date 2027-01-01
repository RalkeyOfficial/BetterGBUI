<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue';
import { addTodo } from '../../api/logs';
import type { Todo } from '../../api/postLists';
import type { List } from '../browse/useList';
import { readDraft, sending, writeDraft } from '../editor/draft';
import Icon from '../Icon.vue';
import { usePost } from './context';
import { unfocused } from './focus';
import { useTodoAct } from './todoAct';
import TodoLevel from './TodoLevel.vue';

const props = defineProps<{ list: List<Todo> }>();
const { post, change } = usePost();
const { busy, failed, run } = useTodoAct(props.list);

const place = `todo/${post.model}/${post.id}`;
const field = useTemplateRef('field');
const level = ref(2);
const said = ref(readDraft(place)?.text ?? '');
watch(said, (text) => writeDraft(place, { text, pictures: [] }), { flush: 'sync' });
// This one can still be on its way, sent before someone went to another tab of the post and back.
if (sending.has(place)) watch(() => sending.has(place), () => (said.value = readDraft(place)?.text ?? ''), { once: true });
const locked = computed(() => busy.value || sending.has(place));

function add(): void {
  field.value!.focus();
  const text = said.value.trim();
  if (locked.value || !text) return;
  run(async () => {
    sending.add(place);
    try {
      await addTodo(post.model, post.id, text, level.value);
      writeDraft(place, null);
      said.value = '';
      change({ todos: post.todos + 1 });
    } finally {
      sending.delete(place);
      if (field.value && unfocused(field.value)) field.value.focus();
    }
  });
}
</script>

<template>
  <form class="todo-new" @submit.prevent="add">
    <input ref="field" v-model="said" type="text" maxlength="200" placeholder="What do you want to do?" aria-label="What do you want to do?" :readonly="locked" />
    <TodoLevel v-model="level" />
    <button type="submit" class="btn main" :disabled="locked"><Icon name="plus" />Add</button>
    <p v-if="failed" role="alert" class="bad">{{ failed }}</p>
    <p class="muted">Subscribers get a notification when you complete one.</p>
  </form>
</template>
