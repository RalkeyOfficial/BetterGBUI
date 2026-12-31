<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Post } from '../../api/post';
import { giverList } from '../../api/postLists';
import { sectionOf } from '../../nav/sections';
import { original } from '../../origin';
import { keys } from '../../queries/keys';
import { useList } from '../browse/useList';
import { full } from '../format';
import Icon from '../Icon.vue';
import { has, usePost } from './context';
import ListMore from './ListMore.vue';
import PersonLine from './PersonLine.vue';

defineProps<{ bounty: NonNullable<Post['bounty']> }>();
const { post, rights } = usePost();
const page = computed(() => original(`/${sectionOf(post.model).slug}/${post.id}`));

const FEW = 4;
const all = ref(false);
const list = useList(() => [...keys.post(post.model, post.id), 'givers'], () => giverList(post.model, post.id), false);
const shown = computed(() => (all.value ? list.items.value : list.items.value.slice(0, FEW)));

function open(): void {
  all.value = true;
  list.more();
}
</script>

<template>
  <section class="card o3">
    <h2>Points to win</h2>
    <p class="score">{{ full(bounty.total) }}</p>
    <p class="muted">{{ bounty.left ? `${full(bounty.left)} still to give out.` : 'All given out.' }}</p>
    <p v-if="has(rights, 'Bounty_Boost', 'Bounty_Award')" class="log-acts">
      <a v-if="has(rights, 'Bounty_Award')" class="btn" :href="`${page}#AwardBountyFormModule`"><Icon name="award" />Hand out points</a>
      <a v-if="has(rights, 'Bounty_Boost')" class="btn" :href="`${page}#BoostBountyFormModule`"><Icon name="hand-coins" />Add points</a>
    </p>
    <template v-if="list.state.value !== 'done' || shown.length">
      <h3>Given by</h3>
      <ul class="person-lines"><PersonLine v-for="giver in shown" :key="giver.key" :who="giver.who">{{ full(giver.points) }}</PersonLine></ul>
      <button v-if="!all && list.items.value.length > FEW" type="button" class="more-btn" @click="open"><Icon name="chevron-down" />Show all {{ full(list.total.value) }}</button>
      <ListMore v-else :list="list" />
    </template>
    <p v-if="bounty.entryMedal || bounty.winnerMedal" class="medals">
      <img v-if="bounty.entryMedal" :src="bounty.entryMedal" alt="" />
      <img v-if="bounty.winnerMedal" :src="bounty.winnerMedal" alt="" />
      <span class="muted">{{ bounty.entryMedal && bounty.winnerMedal ? 'Medals for taking part and for winning' : bounty.entryMedal ? 'Medal for taking part' : 'Medal for winning' }}</span>
    </p>
  </section>
</template>
