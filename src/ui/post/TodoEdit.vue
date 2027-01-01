<script setup lang="ts">
import { computed } from 'vue';
import { editTodo, formOfTodo, type TodoForm } from '../../api/logs';
import type { Todo } from '../../api/postLists';
import { account } from '../account';
import type { List } from '../browse/useList';
import Icon from '../Icon.vue';
import ConfirmButton from './ConfirmButton.vue';
import { usePost } from './context';
import { useTodoAct } from './todoAct';
import TodoLevel from './TodoLevel.vue';
import { changesOf, placeOf, placeOfTodo, stateOf, type TodoChange } from './todoState';

const props = defineProps<{ change: TodoChange; list: List<Todo> }>();
const emit = defineEmits<{ follow: [part: string, until?: Promise<unknown>] }>();
const { post } = usePost();
const { todo, form } = props.change;
const state = stateOf(placeOfTodo(todo));
const changes = changesOf(placeOf(post));
const { run, remove, newest } = useTodoAct(props.list, state);

const plus = computed(() => account.value?.prefs.unlocks.includes('todosplus') ?? false);
const start = formOfTodo(todo);

function close(): void {
  state.failed = '';
  changes.delete(todo.key);
}
function leave(): void {
  close();
  emit('follow', '.todo-change');
}
async function save(): Promise<void> {
  const { change } = props;
  const parts = (Object.keys(start) as (keyof TodoForm)[]).filter((part) => form[part] !== start[part] || change.unclear.includes(part));
  if (!parts.length) return leave();
  const saving = run(async () => {
    const now = newest(todo) ?? todo;
    const mine = Object.fromEntries(parts.map((part) => [part, form[part]]));
    props.list.change(await editTodo(now, { ...formOfTodo(now), ...mine }, plus.value));
    close();
  });
  emit('follow', '.todo-save, .todo-change', saving);
  if ((await saving) === 'unclear') change.unclear = parts;
}
async function trash(): Promise<void> {
  const outcome = await run(async () => {
    await remove(todo);
    close();
  });
  // Without an answer it can be gone all the same.
  if (outcome === 'unclear' && !newest(todo)) close();
}
</script>

<template>
  <li>
    <div class="todo-form" role="group" aria-label="Change this todo" :inert="state.busy" @keydown.esc="$event.isComposing || leave()">
      <label>Todo<input v-model="form.text" type="text" maxlength="200" /></label>
      <div class="todo-parts">
        <div><p>Priority</p><TodoLevel v-model="form.level" /></div>
        <label v-if="!todo.done">How far is it?<span class="todo-slide"><input v-model.number="form.percent" type="range" min="0" :max="Math.max(99, start.percent)" :aria-valuetext="`${form.percent}%`" /><span aria-hidden="true">{{ form.percent }}%</span></span></label>
        <template v-if="plus">
          <label>Deadline<input v-model="form.deadline" type="date" /></label>
          <div class="todo-color">
            <label>Color<input type="color" :class="{ 'todo-blank': !form.color }" :value="form.color || '#f7ce3e'" @input="form.color = ($event.target as HTMLInputElement).value" /></label>
            <button type="button" class="btn" :aria-pressed="!form.color" @click="form.color = ''">No color</button>
          </div>
          <label class="toggle"><input v-model="form.sticky" type="checkbox" />Keep it at the top</label>
        </template>
      </div>
      <p v-if="state.failed" role="alert" class="bad">{{ state.failed }}</p>
      <div class="todo-acts">
        <button type="button" class="btn main todo-save" :disabled="!form.text.trim()" @click="save">Save</button>
        <button type="button" class="btn" @click="leave">Cancel</button>
        <ConfirmButton v-if="todo.mayTrash" class="btn todo-delete" sure="Really delete it?" @yes="emit('follow', '.todo-delete', trash())"><Icon name="trash-2" />Delete</ConfirmButton>
      </div>
    </div>
  </li>
</template>
