<script setup lang="ts">
import { sectionOf } from '../../nav/sections';
import { short } from '../format';
import Icon from '../Icon.vue';

export interface Chip {
  /** Empty for all sections together. */
  model: string;
  name: string;
  href: string;
  count?: number;
}
defineProps<{ chips: Chip[]; current: string }>();
</script>

<template>
  <nav class="chips" aria-label="Section">
    <a v-for="chip in chips" :key="chip.model" :href="chip.href" :aria-current="chip.model === current ? 'page' : undefined">
      <Icon v-if="chip.model" :name="sectionOf(chip.model).icon" />{{ chip.name }}<small v-if="chip.count">{{ short(chip.count) }}</small>
    </a>
  </nav>
</template>
