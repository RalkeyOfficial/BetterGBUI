<script setup lang="ts">
import type { Entry } from '../../api/entries';
import EntryTile from './EntryTile.vue';
import PartFailed from './PartFailed.vue';
import { PERIOD } from './periods';
import type { Loaded } from './useLoad';

defineProps<{ picks: Loaded<Entry[]> }>();
</script>

<template>
  <PartFailed v-if="picks.failed.value" what="The best of today" @retry="picks.retry" />
  <div v-else class="picks">
    <EntryTile v-for="entry in picks.data.value" :key="entry.period + entry.key" :entry="entry" :label="PERIOD[entry.period]" with-game />
  </div>
</template>
