<script setup lang="ts">
import { useId, useTemplateRef } from 'vue';
import Icon from '../Icon.vue';

/** One part of a form. */
defineProps<{ title: string; about?: string; /** For what is recommended: whether it is still open. */ mark?: 'wanted' | 'done' }>();
defineExpose({ focus });

const id = useId();
const box = useTemplateRef('box');
const body = useTemplateRef('body');
/** Goes to its first field, or to the first button when it has no field yet. */
function focus(): void {
  box.value!.scrollIntoView({ block: 'center' });
  (body.value!.querySelector<HTMLElement>('input, textarea') ?? body.value!.querySelector('button'))?.focus({ preventScroll: true });
}
</script>

<template>
  <section ref="box" class="upd-part" :aria-labelledby="id">
    <div class="upd-part-head">
      <h3 :id="id">{{ title }}</h3>
      <span v-if="mark === 'wanted'" class="upd-wanted">Recommended</span>
      <span v-else-if="mark === 'done'" class="upd-done"><Icon name="check" /><span class="sr">Filled in</span></span>
    </div>
    <p v-if="about || $slots.about" class="upd-about"><slot name="about">{{ about }}</slot></p>
    <div ref="body"><slot /></div>
  </section>
</template>
