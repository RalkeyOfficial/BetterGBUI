<script setup lang="ts">
import { nextTick, useTemplateRef } from 'vue';
import Icon from '../Icon.vue';
import { startIn } from './start';

/** An optional part of a form, as one line with what it is set to now. */
defineProps<{
  title: string;
  about?: string;
  /** As plain text. */
  value: string;
  /** Nobody chose the value. */
  quiet?: boolean;
  /** Next to the title. */
  hint?: string;
}>();
const open = defineModel<boolean>('open', { default: false });
defineExpose({ focus });

const box = useTemplateRef('box');
/** Opens it, and goes to its first field or link. */
async function focus(): Promise<void> {
  open.value = true;
  await nextTick();
  box.value!.scrollIntoView({ block: 'nearest' });
  const first = (selector: string) => box.value!.querySelector<HTMLElement>(`.upd-fold-body ${selector}`);
  // Of several answers, the one that is chosen now.
  const to = startIn(box.value!) ?? first(':is(input:checked, input:not([type="file"], [type="radio"]), textarea, select, [contenteditable="true"])') ?? first('a') ?? box.value!.querySelector('button')!;
  to.focus({ preventScroll: true });
  to.scrollIntoView({ block: 'nearest' });
}
</script>

<template>
  <div ref="box" class="upd-fold">
    <button type="button" :aria-expanded="open" @click="open = !open"><b>{{ title }}<small v-if="hint">{{ hint }}</small></b><span :class="{ muted: quiet || !value }">{{ value || 'Empty' }}</span><Icon name="chevron-down" /></button>
    <div v-if="open" class="upd-fold-body"><p class="upd-about"><slot name="about">{{ about }}</slot></p><slot /></div>
  </div>
</template>
