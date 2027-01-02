<script setup lang="ts">
import { useHelp } from './useHelp';
import { usePlain } from './usePlain';

/** One from a list of GameBanana's form. */
const props = defineProps<{ id: string; label: string }>();
const { field, value } = usePlain(() => props.id);
const help = useHelp();
</script>

<template>
  <select v-model="value" v-bind="help" :aria-label="label">
    <option v-for="[one, name] in field?.options" :key="one" :value="one">{{ name }}</option>
  </select>
</template>
