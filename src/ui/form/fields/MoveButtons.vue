<script setup lang="ts">
import { nextTick, useTemplateRef } from 'vue';
import Icon from '../../Icon.vue';

/** Two buttons to move one thing in a list. The focus stays on the button, or goes to the other one at an end. */
const props = defineProps<{ name: string; /** Counted from 0. */ at: number; count: number; /** In a grid, where the next one stands beside it. */ beside?: boolean; /** Where the list is, such as "under Contributors". */ place?: string; /** Whether there is a list before or after this one to go on in. */ before?: boolean; after?: boolean }>();
const emit = defineEmits<{ move: [step: number] }>();
const WAYS = [{ step: -1, beside: 'earlier', below: 'up' }, { step: 1, beside: 'later', below: 'down' }];

const buttons = useTemplateRef<HTMLButtonElement[]>('buttons');
const canGo = (step: number) => (step < 0 ? props.at > 0 || props.before : props.at < props.count - 1 || props.after);
async function move(step: number): Promise<void> {
  emit('move', step);
  await nextTick();
  const to = canGo(step) ? step : -step;
  buttons.value?.[to > 0 ? 1 : 0]?.focus();
}
</script>

<template>
  <button v-for="{ step, ...ways } in WAYS" :key="step" ref="buttons" type="button" class="add-act" :disabled="!canGo(step)" :title="`Move ${beside ? ways.beside : ways.below}`" :aria-label="`Move ${name} ${beside ? ways.beside : ways.below}, now ${at + 1} of ${count}${place ? ` ${place}` : ''}`" @click="move(step)"><Icon :name="beside ? (step < 0 ? 'chevron-left' : 'chevron-right') : 'chevron-down'" :class="{ 'add-flip': !beside && step < 0 }" /></button>
</template>
