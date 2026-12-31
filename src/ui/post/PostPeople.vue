<script setup lang="ts">
import { personList, type PeopleKind } from '../../api/postLists';
import { keys } from '../../queries/keys';
import MoreBelow from '../browse/MoreBelow.vue';
import { useList } from '../browse/useList';
import { amount } from '../format';
import { usePost } from './context';
import MemberFace from './MemberFace.vue';
import MemberName from './MemberName.vue';
import TimeAgo from './TimeAgo.vue';

const props = defineProps<{ kind: PeopleKind }>();
const { post } = usePost();
const list = useList(() => [...keys.post(post.model, post.id), props.kind], () => personList(post.model, post.id, props.kind));
const people = list.items;
</script>

<template>
  <ul class="people" :class="{ stale: list.stale.value }">
    <li v-for="p in people" :key="p.key">
      <a v-if="p.who" :href="p.who.url || undefined">
        <MemberFace :who="p.who" />
        <span><MemberName :who="p.who" /><small><template v-if="kind === 'thankers' && p.points">{{ amount(p.points, 'point') }}, </template><TimeAgo v-if="p.at" :at="p.at" /></small></span>
      </a>
    </li>
  </ul>
  <p v-if="list.state.value === 'done' && !people.length" class="nothing">Nobody yet.</p>
  <MoreBelow :list="list" what="members" />
</template>
