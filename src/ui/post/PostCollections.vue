<script setup lang="ts">
import { computed } from 'vue';
import { collectionList } from '../../api/postLists';
import { keys } from '../../queries/keys';
import EntryTile from '../browse/EntryTile.vue';
import MoreBelow from '../browse/MoreBelow.vue';
import { useList } from '../browse/useList';
import { amount } from '../format';
import { usePost } from './context';

const { post } = usePost();
const list = useList(() => [...keys.post(post.model, post.id), 'collections'], () => collectionList(post.model, post.id));
const entries = computed(() => list.items.value.flatMap((c) => c.entry ?? []));
const hidden = computed(() => list.items.value.length - entries.value.length);
</script>

<template>
  <div class="tiles"><EntryTile v-for="entry in entries" :key="entry.key" :entry="entry" model="Collection" /></div>
  <p v-if="hidden" class="muted private">{{ amount(hidden, 'private collection') }} also {{ hidden === 1 ? 'has' : 'have' }} it.</p>
  <p v-if="list.state.value === 'done' && !list.items.value.length" class="nothing">It is in no collection yet.</p>
  <MoreBelow :list="list" what="collections" />
</template>
