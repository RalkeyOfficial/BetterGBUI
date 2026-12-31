<script setup lang="ts">
import { computed } from 'vue';
import type { Around } from '../../api/postLists';
import EntryTile from '../browse/EntryTile.vue';
import PartFailed from '../browse/PartFailed.vue';
import { useLoad } from '../browse/useLoad';
import { usePost } from './context';

const props = defineProps<{ part: Around }>();
const { post } = usePost();
const { data, failed, retry } = useLoad((signal) => props.part.load(signal), () => props.part.key);
const entries = computed(() => data.value?.filter((entry) => entry.key !== post.key).slice(0, props.part.most));
</script>

<template>
  <PartFailed v-if="failed" class="near" :what="part.title" @retry="retry" />
  <section v-else-if="entries?.length" class="near">
    <div class="head"><h2 :title="part.title">{{ part.title }}</h2><a class="link" :href="part.href">Show all</a></div>
    <div class="tiles"><EntryTile v-for="entry in entries" :key="entry.key" :entry="entry" small /></div>
  </section>
</template>
