<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, useId, watch } from 'vue';
import { type ListConfig, loadConfig } from '../../api/games';
import { featuredList, filterKey, gameFeed, hasFilters, readQuery, sectionList, unsigned } from '../../api/lists';
import { sectionOf } from '../../nav/sections';
import { keys } from '../../queries/keys';
import Icon from '../Icon.vue';
import { setQuery, useAddress } from '../views/router';
import Choices from './Choices.vue';
import EntryList from './EntryList.vue';
import { useList } from './useList';

const props = defineProps<{
  model: string;
  game?: number;
  category?: number;
  /** Only what this member posted. */
  submitter?: number;
  /** What to call the entries in the search field. */
  what?: string;
  /** Only what was featured, the latest first. */
  featured?: boolean;
  stories?: boolean;
  withGame?: boolean;
}>();
const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();

const NAME = 'Generic_Name';
const FEATURED = 'Generic_WasFeatured';
/** GameBanana does not rank these. */
const UNRANKED = ['Collection'];
/** The order GameBanana has without being asked for one. */
const OWN_ORDER = { value: '', name: props.featured ? 'Latest featured' : 'Trending' };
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
  const used = Object.keys(query.value.filters);
  if (props.featured) return used.length === 0;
  if (!props.game || props.category || UNRANKED.includes(props.model)) return false;
  return used.length === 0 || (used.length === 1 && used[0] === NAME && name.value.match === 'contains');
});
const order = computed(() => query.value.sort || (canRank.value ? OWN_ORDER.value : 'Generic_Newest'));
const orders = computed(() => [
  ...(canRank.value ? [OWN_ORDER] : []),
  // Until GameBanana says what the section offers, only the orders every section has.
  ...ROW.filter(({ value }) => (config.value ? config.value.sorts.some((s) => s.value === value) : value === 'Generic_Newest')),
]);
const switches = computed(() => config.value?.switches.filter((one) => !props.featured || one.key !== FEATURED));
const active = computed(() => Object.keys(query.value.filters).length);

const list = useList(
  () => [...keys.feed(props.featured ? 'featured' : 'section'), { model: props.model, game: props.game, category: props.category, submitter: props.submitter }, order.value, query.value.filters, mixed.value],
  () => {
    const { model, game, category, submitter } = props;
    if (order.value === OWN_ORDER.value && props.featured) return featuredList({ model });
    if (order.value === OWN_ORDER.value) return gameFeed(game!, 'default', mixed.value ? undefined : model, name.value.text || undefined);
    const list = sectionList(
      model,
      { ...query.value, sort: order.value },
      { ...(props.featured && { [FEATURED]: 'true' }), ...(submitter && { Generic_Submitter: submitter }), ...(category ? { Generic_Category: category } : game && { Generic_Game: game }) },
    );
    return submitter ? unsigned(list) : list;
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
const match = ref(name.value.match);
let timer: ReturnType<typeof setTimeout> | undefined;
watch(name, (now) => {
  if (now.text.trim() !== text.value.trim()) text.value = now.text;
  if (now.text) match.value = now.match;
});
function setName() {
  clearTimeout(timer);
  const wanted = text.value.trim();
  setQuery({ [filterKey(NAME)]: wanted && `${match.value},${wanted}` });
}
function onType() {
  clearTimeout(timer);
  timer = setTimeout(setName, 350);
}
onBeforeUnmount(() => clearTimeout(timer));

function setMatch() {
  if (text.value.trim()) setName();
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
          v-if="model === 'Mod' && game && canRank && order === OWN_ORDER.value"
          class="toggle"
          title="Turn this off to see requests, sounds, WiPs and the rest too"
        >
          <input type="checkbox" :checked="!mixed" @change="setMixed" />Mods only
        </label>
        <form class="field" role="search" @submit.prevent="setName">
          <Icon name="search" />
          <input v-model="text" type="search" :placeholder="label" :aria-label="label" autocomplete="off" @input="onType" />
        </form>
        <button type="button" class="btn" :aria-expanded="open" :aria-controls="open ? panelId : undefined" @click="open = !open">
          <Icon name="sliders-horizontal" />Filters<span v-if="active" class="num">{{ active }}</span>
        </button>
      </span>
    </div>

    <div v-if="open" :id="panelId" class="filters">
      <div class="name-match">
        <label>
          Name
          <select v-model="match" @change="setMatch">
            <option v-for="option in MATCHES" :key="option.value" :value="option.value">{{ option.name }}</option>
          </select>
        </label>
        <input v-model="text" type="text" aria-label="Text in the name" placeholder="Text" autocomplete="off" @input="onType" @keydown.enter="setName" />
      </div>
      <label v-if="config">
        Order
        <select :value="order" @change="setOrder(valueOf($event))">
          <option v-if="canRank" value="">{{ OWN_ORDER.name }}</option>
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
        <label v-for="one in switches" :key="one.key" class="toggle">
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

    <EntryList :list="list" :model="mixed && order === OWN_ORDER.value ? undefined : model" :stories="stories" :with-game="withGame" :added="featured || order === 'Generic_Newest'">
      <p class="nothing">
        <template v-if="hasFilters(query)">
          Nothing matches what you searched or filtered for. <button type="button" class="link" @click="reset">Show everything</button>
        </template>
        <template v-else>There is nothing here yet.</template>
      </p>
    </EntryList>
  </section>
</template>
