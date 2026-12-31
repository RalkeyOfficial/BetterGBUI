<script setup lang="ts">
import { computed } from 'vue';
import type { Entry } from '../../api/entries';
import { sectionOf } from '../../nav/sections';
import Icon from '../Icon.vue';
import EntryBanner from './EntryBanner.vue';
import EntryLine from './EntryLine.vue';
import EntryStory from './EntryStory.vue';
import EntryTile from './EntryTile.vue';
import GameTile from './GameTile.vue';
import MoreBelow from './MoreBelow.vue';
import type { List } from './useList';

const props = defineProps<{
  list: List<Entry>;
  /** The section all entries are from. Without it they are mixed. */
  model?: string;
  stories?: boolean;
  withGame?: boolean;
  added?: boolean;
  awards?: boolean;
  /** How many there are, when the list itself does not know. */
  total?: number;
}>();

const look = computed(() => {
  if (props.model === 'Game') return 'games';
  if (props.model === 'Member') return 'people';
  if (props.model === 'Studio' || props.model === 'Club') return 'banners';
  if (props.stories) return 'stories';
  return props.model && sectionOf(props.model).lines ? 'lines' : 'tiles';
});
const items = computed(() => props.list.items.value);
const what = computed(() => (props.model && !['Game', 'Member'].includes(props.model) ? sectionOf(props.model).name.toLowerCase() : undefined));
</script>

<template>
  <div :class="{ stale: list.stale.value }" :aria-busy="list.state.value === 'loading'">
    <slot v-if="!items.length && list.state.value === 'done'"><p class="nothing">Nothing here yet.</p></slot>
    <div v-else-if="look === 'games'" class="covers">
      <GameTile v-for="game in items" :key="game.key" :name="game.name" :url="game.url" :banner="game.banner" :icon="game.icon" :sensitive="game.covered ? game.key : undefined" />
    </div>
    <div v-else-if="look === 'people'" class="people">
      <a v-for="member in items" :key="member.key" :href="member.url"><img v-if="!member.covered && (member.icon || member.avatar)" :src="member.icon || member.avatar" alt="" loading="lazy" /><span v-else class="face"><Icon name="user" /></span><b>{{ member.name }}</b></a>
    </div>
    <ul v-else-if="look === 'banners'" class="banners"><EntryBanner v-for="entry in items" :key="entry.key" :entry="entry" /></ul>
    <ul v-else-if="look === 'stories'" class="stories"><EntryStory v-for="entry in items" :key="entry.key" :entry="entry" long /></ul>
    <ul v-else-if="look === 'lines'" class="lines"><EntryLine v-for="entry in items" :key="entry.key" :entry="entry" :with-game="withGame" :added="added" /></ul>
    <div v-else class="tiles"><EntryTile v-for="entry in items" :key="entry.key" :entry="entry" :model="model" :with-game="withGame" :added="added" :awards="awards" /></div>
    <MoreBelow :list="list" :what="what" :total="total" />
  </div>
</template>
