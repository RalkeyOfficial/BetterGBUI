<script setup lang="ts">
import type { Around } from '../../api/postLists';
import EntryTile from '../browse/EntryTile.vue';
import PartFailed from '../browse/PartFailed.vue';
import { useLoad } from '../browse/useLoad';

const props = defineProps<{ part: Around }>();
const { data: entries, failed, retry } = useLoad(() => props.part.load());
</script>

<template>
  <PartFailed v-if="failed" class="near" :what="part.title" @retry="retry" />
  <section v-else-if="entries?.length" class="near">
    <div class="head"><h2 :title="part.title">{{ part.title }}</h2><a class="link" :href="part.href">Show all</a></div>
    <div class="tiles"><EntryTile v-for="entry in entries" :key="entry.key" :entry="entry" small /></div>
  </section>
</template>
