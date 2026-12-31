<script setup lang="ts">
import type { Vote } from '../../api/post';
import { voteList } from '../../api/postLists';
import { keys } from '../../queries/keys';
import { useList } from '../browse/useList';
import { usePost } from './context';
import ListMore from './ListMore.vue';
import PersonLine from './PersonLine.vue';

const props = defineProps<{ vote: Vote }>();
const { post } = usePost();
const list = useList(() => [...keys.post(post.model, post.id), 'votes'], () => voteList(post.model, post.id), false);
const items = list.items;
const nameOf = (value: number) => props.vote.choices.find((c) => c.value === value)?.name;
</script>

<template>
  <ul class="person-lines"><PersonLine v-for="v in items" :key="v.key" :who="v.who" :at="v.at">{{ nameOf(v.choice) }}</PersonLine></ul>
  <p v-if="list.state.value === 'done' && !items.length" class="muted">Nobody yet.</p>
  <ListMore :list="list" />
</template>
