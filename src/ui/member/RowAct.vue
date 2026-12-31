<script lang="ts">
import type { QueryKey } from '@tanstack/vue-query';

export interface RowChoice {
  name: string;
  act: () => Promise<void>;
  /** What else shows it, as in `useAct`. */
  changes: (me: number) => QueryKey[];
  /** What to ask first, for what cannot be undone. */
  sure?: string;
}
</script>

<script setup lang="ts">
import { nextTick, useTemplateRef } from 'vue';
import ConfirmButton from '../post/ConfirmButton.vue';
import { useAct } from '../post/useAct';

/** What the owner of a list can do with one row, after which the row goes away. */
defineProps<{ choices: RowChoice[] }>();
const emit = defineEmits<{ gone: [name: string] }>();

const box = useTemplateRef('box');
let chosen: RowChoice;
const act = useAct(() => chosen.act(), (me) => chosen.changes(me));

async function run(choice: RowChoice): Promise<void> {
  if (act.busy.value) return;
  chosen = choice;
  const tab = box.value!.closest('.part');
  const row = box.value!.closest('li');
  const next = row?.nextElementSibling ?? row?.previousElementSibling;
  const keyboard = !!box.value!.querySelector(':focus-visible');
  if (!(await act.run())) return;
  emit('gone', choice.name);
  if (!keyboard) return;
  await nextTick();
  // The button is gone, so the keyboard goes on at the next row.
  (next?.isConnected ? next.querySelector<HTMLElement>('.row-act button') : tab?.querySelector<HTMLElement>('[aria-current]'))?.focus();
}
</script>

<template>
  <div ref="box" class="row-act">
    <template v-for="choice in choices" :key="choice.name">
      <ConfirmButton v-if="choice.sure" class="btn" :sure="choice.sure" :disabled="act.busy.value" @yes="run(choice)">{{ choice.name }}</ConfirmButton>
      <button v-else type="button" class="btn" :disabled="act.busy.value" @click="run(choice)">{{ choice.name }}</button>
    </template>
    <p v-if="act.failed.value" role="alert" class="bad">{{ act.failed.value }}</p>
  </div>
</template>
