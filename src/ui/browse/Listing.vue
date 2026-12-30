<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, useId, watch } from 'vue';
import { type ListConfig, loadConfig } from '../../api/games';
import { filterKey, gameFeed, hasFilters, readQuery, sectionList } from '../../api/lists';
import { sectionOf } from '../../nav/sections';
import Icon from '../Icon.vue';
import { setQuery, useAddress } from '../views/router';
import Choices from './Choices.vue';
import EntryList from './EntryList.vue';
import { useList } from './useList';

const props = defineProps<{
  model: string;
  game?: number;
  category?: number;
  /** What to call the entries in the search field. */
  what?: string;
  stories?: boolean;
  withGame?: boolean;
}>();
const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();

const NAME = 'Generic_Name';
const TRENDING = { value: '', name: 'Trending' };
const ROW = [
  { value: 'Generic_Newest', name: 'New' },
  { value: 'Generic_LatestUpdated', name: 'Updated' },
  { value: 'Generic_MostLiked', name: 'Most liked' },
  { value: 'Generic_MostDownloaded', name: 'Most downloaded' },
  { value: 'Generic_MostViewed', name: 'Most viewed' },
];
const MATCHES = [
  { value: 'contains', name: 'Contains' },
  { value: 'equals', name: 'Is exactly' },
  { value: 'starts_with', name: 'Starts with' },
  { value: 'ends_with', name: 'Ends with' },
];

const address = useAddress();
const panelId = useId();
const config = shallowRef<ListConfig | null>(null);
const configFailed = ref(false);
const open = ref(false);

const query = computed(() => readQuery(address.value));
const mixed = computed(() => props.model === 'Mod' && address.value.searchParams.get('kinds') === 'all');
const name = computed(() => {
  const [match, ...text] = (query.value.filters[NAME] ?? '').split(',');
  return { match: match || 'contains', text: text.join(',') };
});
// GameBanana only ranks a whole section of a game, at most narrowed down by a text in the title.
const canRank = computed(() => {
  if (!props.game || props.category) return false;
  const used = Object.keys(query.value.filters);
  return used.length === 0 || (used.length === 1 && used[0] === NAME && name.value.match === 'contains');
});
const order = computed(() => query.value.sort || (canRank.value ? TRENDING.value : 'Generic_Newest'));
const orders = computed(() => [
  ...(canRank.value ? [TRENDING] : []),
  // Until GameBanana says what the section offers, only the orders every section has.
  ...ROW.filter(({ value }) => (config.value ? config.value.sorts.some((s) => s.value === value) : value === 'Generic_Newest')),
]);
const active = computed(() => Object.keys(query.value.filters).length);

const list = useList(
  () => JSON.stringify([props.model, props.game, props.category, order.value, query.value.filters, mixed.value]),
  () => {
    const { model, game, category } = props;
    if (order.value === TRENDING.value) return gameFeed(game!, 'default', mixed.value ? undefined : model, name.value.text || undefined);
    return sectionList(
      model,
      { ...query.value, sort: order.value },
      { ...(category ? { Generic_Category: category } : game && { Generic_Game: game }) },
    );
  },
);

// Only the first answer decides whether there is a page at all. Later the list itself says that it failed.
let settled = false;
watch(list.state, (state) => {
  if (state === 'loading' || settled) return;
  settled = true;
  if (state === 'failed') emit('failed', list.error.value);
  else emit('ready');
});

watch(
  () => props.model,
  async (model) => {
    config.value = null;
    configFailed.value = false;
    const found = await loadConfig(model).catch(() => null);
    if (model !== props.model) return;
    config.value = found;
    configFailed.value = !found;
  },
  { immediate: true },
);

const text = ref(name.value.text);
let timer: ReturnType<typeof setTimeout> | undefined;
watch(name, (now) => {
  if (now.text.trim() !== text.value.trim()) text.value = now.text;
});
function setName(match: string) {
  clearTimeout(timer);
  const wanted = text.value.trim();
  setQuery({ [filterKey(NAME)]: wanted && `${match},${wanted}` });
}
function onType() {
  clearTimeout(timer);
  timer = setTimeout(() => setName(name.value.match), 350);
}
onBeforeUnmount(() => clearTimeout(timer));

const match = ref(name.value.match);
function setMatch() {
  if (text.value.trim()) setName(match.value);
}

const setFilter = (key: string, value: string) => setQuery({ [filterKey(key)]: value });
const setOrder = (value: string | null) => setQuery({ _sSort: value });
const setMixed = (event: Event) => setQuery({ kinds: (event.target as HTMLInputElement).checked ? null : 'all' });
function reset() {
  clearTimeout(timer);
  text.value = '';
  match.value = 'contains';
  setQuery(Object.fromEntries(Object.keys(query.value.filters).map((key) => [filterKey(key), null])));
}
const valueOf = (event: Event) => (event.target as HTMLSelectElement).value;
const label = computed(() => `Search ${props.what ?? sectionOf(props.model).name.toLowerCase()}`);
</script>

<template>
  <section class="listing">
    <div class="toolbar">
      <Choices :model-value="order" label="Order" :options="orders" @update:model-value="setOrder" />
      <span class="tail">
        <label
          v-if="model === 'Mod' && canRank && order === TRENDING.value"
          class="toggle"
          title="Turn this off to see requests, sounds, WiPs and the rest too"
        >
          <input type="checkbox" :checked="!mixed" @change="setMixed" />Mods only
        </label>
        <form class="field" role="search" @submit.prevent="setName(name.match)">
          <Icon name="search" />
          <input v-model="text" type="search" :placeholder="label" :aria-label="label" autocomplete="off" @input="onType" />
        </form>
        <button type="button" class="btn" :aria-expanded="open" :aria-controls="open ? panelId : undefined" @click="open = !open">
          <Icon name="sliders-horizontal" />Filters<span v-if="active" class="num">{{ active }}</span>
        </button>
      </span>
    </div>

    <div v-if="open" :id="panelId" class="filters">
      <label>
        Name
        <select v-model="match" @change="setMatch">
          <option v-for="option in MATCHES" :key="option.value" :value="option.value">{{ option.name }}</option>
        </select>
      </label>
      <label v-if="config">
        Order
        <select :value="order" @change="setOrder(valueOf($event))">
          <option v-if="canRank" value="">Trending</option>
          <option v-for="sort in config.sorts" :key="sort.value" :value="sort.value">{{ sort.name }}</option>
        </select>
      </label>
      <label v-for="select in config?.selects" :key="select.key">
        {{ select.name }}
        <select :value="query.filters[select.key] ?? ''" @change="setFilter(select.key, valueOf($event))">
          <option value="">Any</option>
          <option v-for="option in select.options" :key="option.value" :value="option.value">{{ option.name }}</option>
        </select>
      </label>
      <div class="checks">
        <label v-for="one in config?.switches" :key="one.key" class="toggle">
          <input
            type="checkbox"
            :checked="query.filters[one.key] === 'true'"
            @change="setFilter(one.key, ($event.target as HTMLInputElement).checked ? 'true' : '')"
          />{{ one.name }}
        </label>
        <span v-if="configFailed" role="alert">The other filters could not be loaded.</span>
        <button v-if="active" type="button" class="link push" @click="reset">Reset</button>
      </div>
    </div>

    <EntryList :list="list" :model="mixed && order === TRENDING.value ? undefined : model" :stories="stories" :with-game="withGame" :added="order === 'Generic_Newest'">
      <p class="nothing">
        <template v-if="hasFilters(query)">
          Nothing matches what you searched or filtered for. <button type="button" class="link" @click="reset">Show everything</button>
        </template>
        <template v-else>There is nothing here yet.</template>
      </p>
    </EntryList>
  </section>
</template>
