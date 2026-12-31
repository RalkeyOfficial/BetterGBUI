<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import type { Entry } from '../../api/entries';
import { findGames, type GameSet, readConfig, readTopGames } from '../../api/games';
import { filterKey, type ListSource, readQuery, sectionList } from '../../api/lists';
import type { View } from '../../mode';
import { gb } from '../../origin';
import { keys } from '../../queries/keys';
import Choices from '../browse/Choices.vue';
import EntryList from '../browse/EntryList.vue';
import GameTile from '../browse/GameTile.vue';
import PartFailed from '../browse/PartFailed.vue';
import { useList } from '../browse/useList';
import { useLoad } from '../browse/useLoad';
import Icon from '../Icon.vue';
import { setQuery, useAddress } from './router';

defineProps<{ view: View }>();
const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();

type Tab = '' | GameSet;
const TABS: { value: Tab; name: string }[] = [
  { value: '', name: 'All games' },
  { value: 'Trending', name: 'Trending' },
  { value: 'Classics', name: 'Classics' },
  { value: 'New', name: 'New' },
];
const NAME = 'Generic_Name';
const MOST = 'Game_MostSubmissions';

const address = useAddress();
const query = computed(() => readQuery(address.value));
const name = computed(() => (query.value.filters[NAME] ?? '').split(',').slice(1).join(','));
const order = computed(() => query.value.sort || MOST);
const tab = computed<Tab>({
  get: () => (name.value ? '' : (TABS.find((t) => t.value === address.value.searchParams.get('set'))?.value ?? '')),
  set: (value) => {
    text.value = '';
    setQuery({ set: value, [filterKey(NAME)]: null });
  },
});

const config = useLoad(() => readConfig('Game'), () => keys.kept('config', 'Game'));
const orders = computed(() => config.data.value?.sorts ?? [{ value: MOST, name: 'Most Submissions' }]);
const sets = useLoad(() => readTopGames(), () => keys.kept('top games'));

/** GameBanana's list only knows full names. People also type "FNF". */
function gamesNamed(wanted: string): ListSource<Entry> {
  const list = sectionList('Game', { ...query.value, sort: order.value });
  return async (page, signal) => {
    const [found, short] = await Promise.all([list(page, signal), page === 1 && wanted ? findGames(wanted).catch(() => []) : []]);
    const extra = short.filter((g) => !g.name.toLowerCase().includes(wanted.toLowerCase()) && !found.items.some((e) => e.id === g.id));
    return { ...found, items: [...extra.map((g) => ({ key: `Game${g.id}`, id: g.id, model: 'Game', name: g.name, url: g.url, icon: g.icon, banner: '' }) as Entry), ...found.items] };
  };
}
const list = useList(
  () => [...keys.feed('games'), order.value, query.value.filters],
  () => gamesNamed(name.value),
);

let settled = false;
watch(
  [list.state, sets.data, sets.failed],
  () => {
    if (settled) return;
    const state = tab.value ? (sets.data.value ? 'ready' : sets.failed.value ? 'failed' : 'loading') : list.state.value;
    if (state === 'loading') return;
    settled = true;
    if (state === 'failed') emit('failed', list.error.value ?? new Error('no games'));
    else emit('ready');
  },
  { flush: 'post', immediate: true },
);

const text = ref(name.value);
let timer: ReturnType<typeof setTimeout> | undefined;
function search() {
  clearTimeout(timer);
  const wanted = text.value.trim();
  setQuery({ set: null, [filterKey(NAME)]: wanted && `contains,${wanted}` });
}
function onType() {
  clearTimeout(timer);
  timer = setTimeout(search, 350);
}
onBeforeUnmount(() => clearTimeout(timer));
watch(name, (now) => {
  if (now.trim() !== text.value.trim()) text.value = now;
});
</script>

<template>
  <div>
    <div class="head">
      <h1 data-focus tabindex="-1">Games</h1>
      <a class="btn push" :href="gb('/games/add')"><Icon name="plus" />Add a game</a>
    </div>
    <div class="toolbar">
      <Choices v-model="tab" label="Which games" :options="TABS" />
      <span class="tail">
        <label v-if="!tab" class="toggle">
          Order
          <select class="auto" :value="order" @change="setQuery({ _sSort: ($event.target as HTMLSelectElement).value })">
            <option v-for="option in orders" :key="option.value" :value="option.value">{{ option.name }}</option>
          </select>
        </label>
        <form class="field" role="search" @submit.prevent="search">
          <Icon name="search" />
          <input v-model="text" type="search" placeholder="Search games" aria-label="Search games" autocomplete="off" @input="onType" />
        </form>
      </span>
    </div>
    <EntryList v-if="!tab" :list="list" model="Game">
      <p class="nothing">No game with this name. It may not be on GameBanana yet, then you can <a class="link" :href="gb('/games/add')">add it</a>.</p>
    </EntryList>
    <PartFailed v-else-if="sets.failed.value" what="These games" @retry="sets.retry" />
    <div v-else class="covers">
      <GameTile v-for="game in sets.data.value?.[tab]" :key="game.id" :name="game.name" :url="game.url" :banner="game.banner" :icon="game.icon" :mods="game.mods" />
    </div>
  </div>
</template>
