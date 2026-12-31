<script setup lang="ts" generic="T extends string">
import { short } from '../format';

defineProps<{ label: string; options: { value: T; name: string; count?: number }[] }>();
const chosen = defineModel<T | null>({ required: true });
</script>

<template>
  <div class="choices" role="group" :aria-label="label">
    <button v-for="option in options" :key="option.value" type="button" :aria-pressed="option.value === chosen" @click="chosen = option.value">
      {{ option.name }}<small v-if="option.count !== undefined">{{ short(option.count) }}</small>
    </button>
  </div>
</template>
