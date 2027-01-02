<script setup lang="ts">
import { useId, useTemplateRef } from 'vue';
import Icon from '../Icon.vue';
import { startIn } from './start';

/** One part of a form. */
defineProps<{ title: string; about?: string; /** For what is required or recommended: whether it is still open. */ mark?: 'needed' | 'wanted' | 'done' }>();
defineExpose({ focus });

const id = useId();
const box = useTemplateRef('box');
const body = useTemplateRef('body');
/** Goes to what is still open in it, or to its first field, or to the first button when it has no field yet, or to where files are chosen, or else to its title. */
function focus(): void {
  const first = (selector: string) => body.value!.querySelector<HTMLElement>(selector);
  const field = startIn(body.value!) ?? first('input:not([type="file"]), textarea, [contenteditable="true"]') ?? first('select') ?? first('button') ?? first('input') ?? box.value!.querySelector('h3')!;
  // Of several answers, the one that is chosen now.
  const to = (field.matches('[type="radio"]') && field.closest('[role="radiogroup"]')?.querySelector<HTMLElement>('input:checked')) || field;
  // From its title, as far as the field is in sight with that.
  box.value!.scrollIntoView({ block: 'start' });
  to.focus({ preventScroll: true });
  to.scrollIntoView({ block: 'nearest' });
}
</script>

<template>
  <section ref="box" class="upd-part" :aria-labelledby="id">
    <div class="upd-part-head">
      <h3 :id="id" tabindex="-1">{{ title }}</h3>
      <span v-if="mark === 'needed'" class="upd-needed">Required</span>
      <span v-else-if="mark === 'wanted'" class="upd-wanted">Recommended</span>
      <span v-else-if="mark === 'done'" class="upd-done"><Icon name="check" /><span class="sr">Filled in</span></span>
    </div>
    <p v-if="about || $slots.about" class="upd-about"><slot name="about">{{ about }}</slot></p>
    <div ref="body"><slot /></div>
  </section>
</template>
