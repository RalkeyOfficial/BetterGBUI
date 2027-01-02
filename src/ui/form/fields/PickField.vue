<script setup lang="ts">
import { usePlain } from './usePlain';

/** One from a list of GameBanana's form. */
const props = defineProps<{ id: string; label: string }>();
const { field, value } = usePlain(() => props.id);
</script>

<template>
  <select v-model="value" :aria-label="label">
    <option v-for="[one, name] in field?.options" :key="one" :value="one">{{ name }}</option>
  </select>
</template>
