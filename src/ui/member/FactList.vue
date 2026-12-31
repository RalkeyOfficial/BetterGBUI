<script setup lang="ts">
import { computed } from 'vue';
import type { Fact } from '../../api/profile';

const props = defineProps<{ facts: Fact[] }>();
/** Long ones do not fit next to their name. */
const long = computed(() => props.facts.some(({ value, url }) => !url && value.length > 60));
const shown = (value: string) => value.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
</script>

<template>
  <dl class="fact-list" :class="{ long }">
    <template v-for="(fact, i) in facts" :key="i">
      <dt>{{ fact.name }}</dt>
      <dd><a v-if="fact.url" class="link" :href="fact.url" rel="noopener">{{ shown(fact.value) }}</a><template v-else>{{ fact.value }}</template></dd>
    </template>
  </dl>
</template>
