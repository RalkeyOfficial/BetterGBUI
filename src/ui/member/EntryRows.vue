<script setup lang="ts">
import type { EntryRow } from '../../api/profileLists';
import EntryBanner from '../browse/EntryBanner.vue';
import EntryTile from '../browse/EntryTile.vue';
import GameTile from '../browse/GameTile.vue';
import Icon from '../Icon.vue';

/** Posts, or what else a member follows. */
withDefaults(defineProps<{ rows: EntryRow[]; model?: 'Content' | 'Member' | 'Studio' | 'Game' }>(), { model: 'Content' });
const LOOKS = { Content: 'tiles', Member: 'crowd', Game: 'covers' };
</script>

<template>
  <ul v-if="model === 'Studio'" class="banners">
    <EntryBanner v-for="row in rows" :key="row.key" :entry="row.entry"><slot :row="row" /></EntryBanner>
  </ul>
  <ul v-else :class="LOOKS[model]">
    <li v-for="row in rows" :key="row.key">
      <a v-if="model === 'Member'" :href="row.entry.url">
        <span class="portrait"><img v-if="!row.entry.covered && (row.entry.icon || row.entry.avatar)" :src="row.entry.icon || row.entry.avatar" alt="" loading="lazy" /><Icon v-else name="user" /></span>
        <b>{{ row.entry.name }}</b>
      </a>
      <GameTile v-else-if="model === 'Game'" :name="row.entry.name" :url="row.entry.url" :banner="row.entry.banner" :icon="row.entry.icon" :sensitive="row.entry.covered ? row.entry.key : undefined" />
      <EntryTile v-else :entry="row.entry" with-game />
      <slot :row="row" />
    </li>
  </ul>
</template>
