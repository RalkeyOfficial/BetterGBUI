<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { type Category, categoryPath, type GamePage, loadArtwork, loadCategories, loadCategory, loadGame, readGame } from '../../api/games';
import { type View, viewHref } from '../../mode';
import { sectionOf } from '../../nav/sections';
import { keys } from '../../queries/keys';
import AboutGame from '../browse/AboutGame.vue';
import Artwork from '../browse/Artwork.vue';
import Carousel from '../browse/Carousel.vue';
import CategoryColumn from '../browse/CategoryColumn.vue';
import Crumbs from '../browse/Crumbs.vue';
import FeaturedOfGame from '../browse/FeaturedOfGame.vue';
import GameHead from '../browse/GameHead.vue';
import GameTabs from '../browse/GameTabs.vue';
import { gameTabName, isSectionTab } from '../browse/gameTabs';
import GetStarted from '../browse/GetStarted.vue';
import Listing from '../browse/Listing.vue';
import { REPLY_MODELS } from '../browse/replyModels';
import ReplyList from '../browse/ReplyList.vue';
import { useLoad } from '../browse/useLoad';
import { hasFilters, readQuery } from '../../api/lists';
import { useAddress } from './router';

type GameViewName = Extract<View, { name: 'game' | 'category' }>;
const props = defineProps<{ view: View }>();
const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();

interface Shown {
  /** A few categories belong to no game. */
  game: GamePage | null;
  tab: string;
  path: Category[];
  roots: Category[];
  /** The whole path, when finding it takes long. */
  later?: Promise<Category[] | null>;
}
/** How long a page waits for the way to its category. In a wide tree finding it takes many requests. */
const PATIENCE = 1200;

const address = useAddress();
const found = shallowRef<Shown | null>(null);
/** The game on screen, or on its way there. */
const gameId = ref(0);
const { data: latest } = useLoad((signal) => readGame(gameId.value, signal), () => keys.game(gameId.value), () => gameId.value > 0);
const shown = computed(() => found.value && { ...found.value, game: latest.value?.id === found.value.game?.id ? latest.value : found.value.game });
const artwork = ref('');
const top = useTemplateRef('top');
let turn = new AbortController();
onBeforeUnmount(() => turn.abort());

/** Whether the keyboard is at the line that says the page is loading. */
const focused = () => !shown.value && !!top.value && (top.value.getRootNode() as ShadowRoot).activeElement === top.value.querySelector('[data-focus]');

async function find(view: GameViewName, signal: AbortSignal): Promise<Shown> {
  const rootsOf = async (game: GamePage, model: string) =>
    model === 'Mod' ? game.categories : loadCategories(model, { game: game.id }, 'a_to_z', true).catch(() => []);
  if (view.name === 'game') {
    gameId.value = view.id;
    const game = await loadGame(view.id);
    return { game, tab: view.tab, path: [], roots: isSectionTab(view.tab) ? await rootsOf(game, view.tab) : [] };
  }
  const { model, id } = view;
  const category = await loadCategory(model, id);
  const alone = [{ id, name: category.name, count: 0, inside: 0, icon: '' }];
  if (!category.game) return { game: null, tab: model, path: alone, roots: [] };
  if (signal.aborted) throw signal.reason;
  gameId.value = category.game.id;
  const game = await loadGame(category.game.id);
  const roots = await rootsOf(game, model);
  const later = categoryPath(model, id, roots, signal).catch(() => null);
  const path = await Promise.race([later, new Promise<undefined>((resolve) => setTimeout(resolve, PATIENCE))]);
  return { game, tab: model, roots, path: path ?? alone, later: path === undefined ? later : undefined };
}

watch(
  () => props.view as GameViewName,
  async (view) => {
    if (view.name !== 'game' && view.name !== 'category') return;
    turn.abort();
    const { signal } = (turn = new AbortController());
    try {
      const next = await find(view, signal);
      if (signal.aborted) return;
      if (next.game?.id !== shown.value?.game?.id) {
        artwork.value = '';
        const id = next.game?.id;
        if (id) loadArtwork(id).then((src) => shown.value?.game?.id === id && (artwork.value = src));
      }
      const waited = focused();
      found.value = next;
      if (waited) nextTick(() => top.value?.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true }));
      next.later?.then((path) => path && !signal.aborted && (found.value = { ...next, path }));
      document.title = [next.path.at(-1)?.name ?? (next.tab === 'Mod' ? '' : gameTabName(next.tab)), next.game?.name, 'GameBanana'].filter(Boolean).join(' - ');
      if (!isSectionTab(next.tab) && ['start', 'about'].includes(next.tab)) settle();
    } catch (error) {
      if (!signal.aborted) emit('failed', error);
    }
  },
  { immediate: true },
);

let settled = false;
function settle() {
  settled = true;
  emit('ready');
}
// Once there is a game on screen, a list that fails says so in its own place.
const onListFailed = (error: unknown) => !settled && emit('failed', error);

const last = computed(() => shown.value?.path.at(-1));
const total = computed(() => {
  const { game, tab, roots } = shown.value!;
  return (tab === 'Mod' ? game?.mods : game?.sections.find((s) => s.model === tab)?.count) || roots.reduce((sum, c) => sum + c.count, 0);
});
const crumbs = computed(() => {
  const { game, tab, path } = shown.value!;
  return [
    { name: 'Games', href: viewHref({ name: 'games' }) },
    ...(game ? [{ name: game.name, href: viewHref({ name: 'game', id: game.id, tab: 'Mod' }) }, { name: gameTabName(tab), href: viewHref({ name: 'game', id: game.id, tab }) }] : []),
    ...path.map((c) => ({ name: c.name, href: viewHref({ name: 'category', model: tab, id: c.id }) })),
  ];
});
const replyModels = computed(() => REPLY_MODELS.filter((m) => m === 'Mod' || shown.value?.game?.sections.some((s) => s.model === m && s.count)));
</script>

<template>
  <div v-if="!shown" ref="top"><p class="nothing" role="status" data-focus tabindex="-1">Loading…</p></div>
  <div v-else ref="top">
    <Artwork v-if="artwork" :key="artwork" :src="artwork" tall />
    <Crumbs :steps="crumbs" />
    <template v-if="shown.game">
      <GameHead :key="shown.game.id" :game="shown.game" />
      <GameTabs :game="shown.game" :tab="shown.tab" />
    </template>
    <div v-else class="head"><h1 data-focus tabindex="-1">{{ last?.name }}</h1></div>

    <GetStarted v-if="shown.game && shown.tab === 'start'" :game="shown.game" />
    <AboutGame v-else-if="shown.game && shown.tab === 'about'" :game="shown.game" />
    <ReplyList v-else-if="shown.game && shown.tab === 'replies'" :game="shown.game.id" :models="replyModels" @ready="settle" @failed="onListFailed" />
    <FeaturedOfGame v-else-if="shown.game && shown.tab === 'featured'" :game="shown.game.id" @ready="settle" @failed="onListFailed" />
    <div v-else :class="{ split: shown.game && shown.roots.length }">
      <CategoryColumn v-if="shown.game && shown.roots.length" :game="shown.game.id" :model="shown.tab" :path="shown.path" :total="total" />
      <div class="listed">
        <Carousel v-if="shown.game && shown.tab === 'Mod' && !last && !hasFilters(readQuery(address))" :game="shown.game.id" :name="shown.game.name" />
        <Listing
          :key="`${shown.game?.id} ${shown.tab}`"
          :model="shown.tab"
          :game="shown.game?.id"
          :category="last?.id"
          :what="last?.name ?? sectionOf(shown.tab).name.toLowerCase()"
          @ready="settle"
          @failed="onListFailed"
        />
      </div>
    </div>
  </div>
</template>
