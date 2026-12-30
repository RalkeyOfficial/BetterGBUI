<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Vote } from '../../api/post';
import { full } from '../format';
import { usePost } from './context';
import VoteList from './VoteList.vue';

const props = defineProps<{ vote: Vote }>();
const { post } = usePost();

const idea = post.model === 'Idea';
const tab = ref<'results' | 'who'>('results');
const TABS = [
  ['results', 'Results'],
  ['who', idea ? 'Ratings' : 'Votes'],
] as const;
const total = computed(() => props.vote.choices.reduce((sum, c) => sum + c.votes, 0));
const share = (votes: number) => (total.value ? Math.round((votes / total.value) * 100) : 0);
</script>

<template>
  <section class="o4">
    <div class="code-head">
      <h2>{{ idea ? 'Rate this idea' : 'Vote' }}</h2>
      <div class="choices"><button v-for="[key, name] in TABS" :key="key" type="button" :aria-pressed="tab === key" @click="tab = key">{{ name }}</button></div>
    </div>
    <ul v-if="tab === 'results'" class="bars">
      <li v-for="c in vote.choices" :key="c.value"><span>{{ c.name }}</span><b>{{ full(c.votes) }}</b><small>{{ share(c.votes) }}%</small><i :style="{ width: `${share(c.votes)}%` }" /></li>
    </ul>
    <VoteList v-else :vote="vote" />
  </section>
</template>
