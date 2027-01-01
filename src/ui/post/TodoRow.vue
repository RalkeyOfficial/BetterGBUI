<script setup lang="ts">
import { computed } from 'vue';
import { toggleTodo } from '../../api/logs';
import type { Todo } from '../../api/postLists';
import type { List } from '../browse/useList';
import Icon from '../Icon.vue';
import ConfirmButton from './ConfirmButton.vue';
import { isMember } from './context';
import { useTodoAct } from './todoAct';
import TodoItem from './TodoItem.vue';
import { placeOfTodo, stateOf } from './todoState';

const props = defineProps<{ todo: Todo; list: List<Todo>; /** Its form opens once it is known what is newest. */ opening: boolean }>();
const emit = defineEmits<{ change: []; follow: [part: string, until: Promise<unknown>] }>();
const state = stateOf(placeOfTodo(props.todo));
const { run, remove, newest } = useTodoAct(props.list, state);

const off = computed(() => state.busy || state.ticked !== null || props.opening);
async function tick(): Promise<void> {
  const { todo } = props;
  state.ticked = !todo.done;
  let now = state.ticked;
  const outcome = await run(async () => {
    const toggled = await toggleTodo(todo);
    now = toggled.done;
    props.list.change(toggled);
  });
  // GameBanana only turns it around.
  if (now !== state.ticked) state.failed = now ? 'This was open already, so now it is ticked again. Untick it if it is not done.' : 'This was ticked already, so now it is open again. Tick it again if it is done.';
  // There is nothing left to check when the list shows that it worked.
  if (outcome === 'unclear' && newest(todo)?.done === state.ticked) state.failed = '';
  state.ticked = null;
}
</script>

<template>
  <!-- What someone does belongs to their account, so that is known first. The classes keep the room for it. -->
  <TodoItem :todo="todo" :class="{ 'todo-mine': todo.mayEdit || todo.mayTrash, 'todo-tickable': todo.mayEdit }">
    <template v-if="isMember && todo.mayEdit" #box>
      <!-- The second half of a double click would undo the first, or tick the next one. -->
      <label class="todo-tick" @click="$event.detail > 1 && $event.preventDefault()"><input type="checkbox" class="todo-box" :checked="state.ticked ?? todo.done" :disabled="off" :aria-label="`Done: ${todo.text}`" @change="emit('follow', '.todo-box', tick())" /></label>
    </template>
    <button v-if="isMember && todo.mayEdit" type="button" class="file-info todo-change" :disabled="off" :aria-label="`Change: ${todo.text}`" title="Change" @click="emit('change')"><Icon name="pencil" /></button>
    <ConfirmButton v-else-if="isMember && todo.mayTrash" class="file-info todo-delete" title="Delete" sure="Really delete it?" :disabled="off" @yes="emit('follow', '.todo-delete', run(() => remove(todo)))"><Icon name="trash-2" /><span class="sr">Delete: {{ todo.text }}</span></ConfirmButton>
    <p v-if="opening" role="status" class="muted">Looking for newer changes…</p>
    <p v-else-if="state.failed" role="alert" class="bad">{{ state.failed }}</p>
  </TodoItem>
</template>
