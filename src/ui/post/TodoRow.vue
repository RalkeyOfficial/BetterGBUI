<script setup lang="ts">
import { computed } from 'vue';
import { toggleTodo } from '../../api/logs';
import type { Todo } from '../../api/postLists';
import type { List } from '../browse/useList';
import Icon from '../Icon.vue';
import ConfirmButton from './ConfirmButton.vue';
import { useTodoAct } from './todoAct';
import TodoItem from './TodoItem.vue';
import { stateOf } from './todoState';

const props = defineProps<{ todo: Todo; list: List<Todo> }>();
const emit = defineEmits<{ change: []; follow: [part: string, until: Promise<unknown>] }>();
const state = stateOf(`Todo/${props.todo.key}`);
const { run, remove, newest } = useTodoAct(props.list, state);

const off = computed(() => state.busy || state.ticked !== null);
async function tick(): Promise<void> {
  const { todo } = props;
  state.ticked = !todo.done;
  const outcome = await run(async () => props.list.change(await toggleTodo(todo)));
  // There is nothing left to check when the list shows that it worked.
  if (outcome === 'unclear' && newest(todo)?.done === state.ticked) state.failed = '';
  state.ticked = null;
}
</script>

<template>
  <TodoItem :todo="todo">
    <template v-if="todo.mayEdit" #box>
      <!-- The second half of a double click would undo the first, or tick the next one. -->
      <label class="todo-tick" @click="$event.detail > 1 && $event.preventDefault()"><input type="checkbox" class="todo-box" :checked="state.ticked ?? todo.done" :disabled="off" :aria-label="`Done: ${todo.text}`" @change="emit('follow', '.todo-box', tick())" /></label>
    </template>
    <button v-if="todo.mayEdit" type="button" class="file-info todo-change" :disabled="off" :aria-label="`Change: ${todo.text}`" title="Change" @click="emit('change')"><Icon name="pencil" /></button>
    <ConfirmButton v-else-if="todo.mayTrash" class="file-info todo-delete" title="Delete" sure="Really delete it?" :disabled="off" @yes="emit('follow', '.todo-delete', run(() => remove(todo)))"><Icon name="trash-2" /><span class="sr">Delete: {{ todo.text }}</span></ConfirmButton>
    <p v-if="state.failed" role="alert" class="bad">{{ state.failed }}</p>
  </TodoItem>
</template>
