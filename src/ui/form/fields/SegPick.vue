<script setup lang="ts">
import { useId } from 'vue';

/** One of a few short answers, next to each other. */
defineProps<{ label: string; options: [value: string, name: string][] }>();
const value = defineModel<string>({ required: true });
const id = useId();
</script>

<template>
  <span class="add-seg" role="radiogroup" :aria-label="label">
    <label v-for="[one, name] in options" :key="one"><input v-model="value" type="radio" :name="id" :value="one" />{{ name }}</label>
  </span>
</template>
