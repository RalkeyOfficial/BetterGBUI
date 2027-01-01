<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef } from 'vue';
import { editTodo, formOfTodo, type TodoForm } from '../../api/logs';
import type { Todo } from '../../api/postLists';
import { account } from '../account';
import type { List } from '../browse/useList';
import Icon from '../Icon.vue';
import ConfirmButton from './ConfirmButton.vue';
import { useTodoAct } from './todoAct';
import TodoLevel from './TodoLevel.vue';

const props = defineProps<{ /** As it was when this opened. */ todo: Todo; list: List<Todo> }>();
const emit = defineEmits<{ close: []; follow: [part: string, until: Promise<unknown>] }>();
const { busy, failed, run, remove } = useTodoAct(props.list);

const plus = computed(() => account.value?.prefs.unlocks.includes('todosplus') ?? false);
const start = formOfTodo(props.todo);
const form = ref({ ...start });
const words = useTemplateRef('words');
onMounted(() => words.value!.focus());

const newest = () => props.list.items.value.find(({ key }) => key === props.todo.key);
/** What was changed or sent. GameBanana can have what got no answer, so putting that back is a change too. */
const changed = new Set<keyof TodoForm>();

function leave(): void {
  emit('close');
  emit('follow', '.todo-change', Promise.resolve());
}
function save(): void {
  for (const part of Object.keys(start) as (keyof TodoForm)[]) if (form.value[part] !== start[part]) changed.add(part);
  if (!changed.size) return leave();
  const saving = run(async () => {
    const now = newest() ?? props.todo;
    const mine = Object.fromEntries([...changed].map((part) => [part, form.value[part]]));
    props.list.change(await editTodo(now, { ...formOfTodo(now), ...mine }, plus.value));
    emit('close');
  });
  emit('follow', '.todo-save, .todo-change', saving);
}
async function trash(): Promise<void> {
  await run(async () => {
    await remove(props.todo);
    emit('close');
  });
  // Without an answer it can be gone all the same.
  if (!newest()) emit('close');
}
</script>

<template>
  <li>
    <div class="todo-form" role="group" aria-label="Change this todo" :inert="busy" @keydown.esc="$event.isComposing || leave()">
      <label>Todo<input ref="words" v-model="form.text" type="text" maxlength="200" /></label>
      <div class="todo-parts">
        <div><p>Priority</p><TodoLevel v-model="form.level" /></div>
        <label v-if="!todo.done">How far is it?<span class="todo-slide"><input v-model.number="form.percent" type="range" min="0" :max="Math.max(99, start.percent)" :aria-valuetext="`${form.percent}%`" /><span aria-hidden="true">{{ form.percent }}%</span></span></label>
        <template v-if="plus">
          <label>Deadline<input v-model="form.deadline" type="date" /></label>
          <div class="todo-color">
            <label>Color<input type="color" :value="form.color || '#f7ce3e'" @input="form.color = ($event.target as HTMLInputElement).value" /></label>
            <button type="button" class="btn" :aria-pressed="!form.color" @click="form.color = ''">No color</button>
          </div>
          <label class="toggle"><input v-model="form.sticky" type="checkbox" />Keep it at the top</label>
        </template>
      </div>
      <p v-if="failed" role="alert" class="bad">{{ failed }}</p>
      <div class="todo-acts">
        <button type="button" class="btn main todo-save" :disabled="!form.text.trim()" @click="save">Save</button>
        <button type="button" class="btn" @click="leave">Cancel</button>
        <ConfirmButton v-if="todo.mayTrash" class="btn todo-delete" sure="Really delete it?" @yes="emit('follow', '.todo-delete', trash())"><Icon name="trash-2" />Delete</ConfirmButton>
      </div>
    </div>
  </li>
</template>
