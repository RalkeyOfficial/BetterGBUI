<script setup lang="ts" generic="T extends string">
import { useId } from 'vue';

/** One of a few answers, each on a card with what it means. */
defineProps<{ label: string; options: { value: T; title: string; about: string }[] }>();
const value = defineModel<T | ''>({ required: true });
const id = useId();
</script>

<template>
  <div class="upd-cards" role="radiogroup" :aria-label="label">
    <label v-for="one in options" :key="one.value"><input v-model="value" type="radio" :name="id" :value="one.value" :aria-label="one.title" :aria-describedby="`${id}-${one.value}`" /><span><b>{{ one.title }}</b><small :id="`${id}-${one.value}`">{{ one.about }}</small></span></label>
  </div>
</template>
