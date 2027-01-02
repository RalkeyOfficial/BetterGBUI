<script setup lang="ts">
import { type Component, computed, nextTick, shallowRef, useTemplateRef, watch } from 'vue';
import type { View } from '../../mode';
import { cssOf } from '../../style/paint';
import { worn } from '../../style/worn';
import { openOriginal } from '../account';
import SiteFooter from '../SiteFooter.vue';
import '../browse/browse.css';
import { stopSound } from '../browse/player';
import AddView from '../form/AddView.vue';
import StartView from '../form/StartView.vue';
import AccountViews from './AccountViews.vue';
import CommunityView from './CommunityView.vue';
import FeaturedView from './FeaturedView.vue';
import GamesView from './GamesView.vue';
import GameView from './GameView.vue';
import GuildView from './GuildView.vue';
import HomeView from './HomeView.vue';
import MemberView from './MemberView.vue';
import PostView from './PostView.vue';
import { followViewLinks, titleOf, useView } from './router';
import SearchView from './SearchView.vue';
import SectionView from './SectionView.vue';

const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();

const PAGES: Partial<Record<View['name'], Component>> = {
  home: HomeView,
  games: GamesView,
  section: SectionView,
  featured: FeaturedView,
  // One page, so the game stays on screen while its sections and categories change.
  game: GameView,
  category: GameView,
  search: SearchView,
  community: CommunityView,
  post: PostView,
  member: MemberView,
  guild: GuildView,
  start: StartView,
  add: AddView,
};

const view = useView();
const failed = shallowRef(false);
const attempt = shallowRef(0);
const root = useTemplateRef('root');
const page = computed(() => PAGES[view.value.name] ?? AccountViews);
let shown = false;

function onReady() {
  shown = true;
  emit('ready');
}

function onFailed(error: unknown) {
  // The first page gives way to the original one. Later ones are not worth losing this page for.
  if (shown) failed.value = true;
  else emit('failed', error);
}

/** Browsers leave a half visible tab or tile where it is when it gets the focus. */
function showWhole({ target }: FocusEvent) {
  const element = target as HTMLElement;
  const row = element.matches(':focus-visible') && element.closest('.tabs, .choices, .chips, .picks');
  // Tiles snap to the start, and would jump back from anywhere else.
  if (row) element.scrollIntoView({ block: 'nearest', inline: row.matches('.picks') ? 'start' : 'nearest' });
}

function retry() {
  failed.value = false;
  attempt.value++;
}

watch(view, async (next) => {
  document.title = titleOf(next);
  if (failed.value) retry();
  stopSound();
  await nextTick();
  root.value?.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true });
});
</script>

<template>
  <div ref="root" :class="worn && { dressed: true, light: worn.light, barred: worn.bar }" :style="worn?.vars" @click="followViewLinks" @focusin="showWhole">
    <div v-if="worn" class="wall" aria-hidden="true" :style="cssOf(worn.page)" />
    <div class="page" :class="page === AccountViews ? 'view' : 'browse'" :style="worn ? cssOf(worn.wrap) : undefined"><main>
      <div v-if="failed" role="alert" class="failed">
        <p>This page could not be loaded.</p>
        <button type="button" class="action" @click="retry">Try again</button>
        <button type="button" class="action" @click="openOriginal">Open GameBanana's own page</button>
      </div>
      <component :is="page" v-else :key="attempt" :view="view" @ready="onReady" @failed="onFailed" />
    </main></div>
    <SiteFooter v-if="!['all', 'add'].includes(view.name)" />
  </div>
</template>

<style>
/* The footer starts below the window, so it does not jump while a page loads. */
.page {
  min-height: calc(100vh - 56px);
}
</style>
