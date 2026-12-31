<script setup lang="ts">
import { computed, watch } from 'vue';
import type { Reply } from '../../api/entries';
import { replyList } from '../../api/lists';
import { sectionOf } from '../../nav/sections';
import { keys } from '../../queries/keys';
import { ago } from '../format';
import Icon from '../Icon.vue';
import { useAddress } from '../views/router';
import MoreBelow from './MoreBelow.vue';
import SectionChips from './SectionChips.vue';
import { useList } from './useList';

const props = defineProps<{
  /** The sections to choose from. */
  models: string[];
  game?: number;
  /** Only on what this member posted. */
  member?: number;
}>();
const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();
defineSlots<{ /** Another way to show one. */ default?: (of: { reply: Reply }) => unknown }>();

const KEY = '_sModelName';
const address = useAddress();
const model = computed(() => address.value.searchParams.get(KEY) ?? '');
const hrefOf = (chosen: string) => {
  const url = new URL(address.value);
  if (chosen) url.searchParams.set(KEY, chosen);
  else url.searchParams.delete(KEY);
  return url.href;
};
const chips = computed(() => [
  { model: '', name: 'All', href: hrefOf('') },
  // The address can ask for any kind.
  ...[...new Set([...props.models, model.value])]
    .filter(Boolean)
    .map((m) => ({ model: m, name: sectionOf(m).name, href: hrefOf(m) }))
    .sort((a, b) => a.name.localeCompare(b.name)),
]);

const list = useList(
  () => [...keys.feed('replies'), { game: props.game, member: props.member, model: model.value }],
  () => replyList({ model: model.value || undefined, game: props.game, member: props.member }),
);
watch(
  list.state,
  (state) => {
    if (state === 'loading') return;
    if (state === 'failed' && !list.items.value.length) emit('failed', list.error.value);
    else emit('ready');
  },
  { immediate: true },
);
</script>

<template>
  <SectionChips :chips="chips" :current="model" />
  <p v-if="!list.items.value.length && list.state.value === 'done'" class="nothing">Nobody has replied to anything here yet.</p>
  <ul v-else-if="$slots.default" class="talks" :class="{ stale: list.stale.value }">
    <li v-for="reply in list.items.value" :key="reply.key"><slot :reply="reply" /></li>
  </ul>
  <ul v-else class="stories" :class="{ stale: list.stale.value }">
    <li v-for="reply in list.items.value" :key="reply.key" class="story said">
      <img v-if="reply.avatar" class="face" :src="reply.avatar" alt="" loading="lazy" />
      <span v-else class="face"><Icon name="user" /></span>
      <a :href="reply.entry.url">
        <strong>{{ reply.entry.name }}</strong>
        <span v-if="!reply.entry.covered" class="excerpt"><b>{{ reply.who }}</b> {{ reply.said || 'posted a picture' }}</span>
        <small>{{ [reply.entry.kind, reply.entry.game?.name, reply.at && `${ago(reply.at)} ago`].filter(Boolean).join(', ') }}</small>
      </a>
    </li>
  </ul>
  <MoreBelow :list="list" what="replies" />
</template>
