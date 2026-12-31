<script setup lang="ts">
import { computed, reactive, ref, shallowRef, watch } from 'vue';
import type { Entry, EntryGame } from '../../api/entries';
import { loadArtwork, loadGame } from '../../api/games';
import { SEARCH_FIELDS, searchList, type SectionCount } from '../../api/lists';
import { type View, viewHref } from '../../mode';
import { sectionOf } from '../../nav/sections';
import { keys } from '../../queries/keys';
import Artwork from '../browse/Artwork.vue';
import EntryList from '../browse/EntryList.vue';
import GamePicker from '../browse/GamePicker.vue';
import GameTile from '../browse/GameTile.vue';
import SectionChips from '../browse/SectionChips.vue';
import { useList } from '../browse/useList';
import { full } from '../format';
import Icon from '../Icon.vue';
import { goTo, setQuery, useAddress } from './router';

defineProps<{ view: View }>();
const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();

// The sections GameBanana searches, which it only names for a term that was found in them.
const MODELS = [
  ...['App', 'Article', 'Blog', 'Bug', 'Club', 'Concept', 'Contest', 'Event', 'Game', 'Idea', 'Initiative', 'Jam', 'Member', 'Mod', 'Model', 'News', 'Poll'],
  ...['Project', 'Question', 'Request', 'Review', 'Script', 'Sound', 'Spray', 'Studio', 'Thread', 'Tool', 'Tutorial', 'Wiki', 'Wip'],
].sort((a, b) => sectionOf(a).name.localeCompare(sectionOf(b).name));
const ORDERS = [
  { value: 'best_match', name: 'Best match' },
  { value: 'popularity', name: 'Popularity' },
  { value: 'date', name: 'Newest' },
  { value: 'udate', name: 'Latest updated' },
];
const FIELDS: Record<(typeof SEARCH_FIELDS)[number], string> = {
  name: 'Name',
  description: 'Description',
  article: 'Article',
  attribs: 'Attributes',
  studio: 'Studio',
  owner: 'Owner',
  credits: 'Credits',
};
/** GameBanana refuses anything shorter. */
const SHORTEST = 2;

const address = useAddress();
const asked = computed(() => {
  const { searchParams: q } = address.value;
  const fields = (q.get('_csvFields') ?? '').split(',').filter((f) => f in FIELDS);
  return {
    term: (q.get('_sSearchString') ?? '').trim(),
    model: q.get('_sModelName') ?? '',
    game: Number(q.get('_idGameRow')) || 0,
    order: ORDERS.find((o) => o.value === q.get('_sOrder'))?.value ?? 'best_match',
    fields: fields.length ? fields : [...SEARCH_FIELDS],
  };
});
const valid = computed(() => asked.value.term.length >= SHORTEST);
const hrefOf = (change: Record<string, string>) => {
  const url = new URL(address.value);
  for (const [key, value] of Object.entries(change)) value ? url.searchParams.set(key, value) : url.searchParams.delete(key);
  return url.href;
};

const form = reactive({ term: '', model: '', game: null as EntryGame | null });
const options = ref(false);
const artwork = ref('');
watch(
  asked,
  async ({ term, model, game }, before) => {
    // What is typed but not searched for yet stays when only an option changes.
    if (term !== before?.term) form.term = term;
    if (model !== before?.model) form.model = model;
    if (game === before?.game) return;
    form.game = null;
    artwork.value = '';
    if (!game) return;
    loadArtwork(game).then((src) => asked.value.game === game && (artwork.value = src));
    const found = await loadGame(game).catch(() => null);
    if (asked.value.game === game)
      form.game = { id: game, name: found?.name ?? `Game ${game}`, icon: found?.icon ?? '', url: viewHref({ name: 'game', id: game, tab: 'Mod' }) };
  },
  { immediate: true },
);

const source = (model: string) => searchList({ ...asked.value, model: model || undefined, game: asked.value.game || undefined });
const list = useList<Entry>(
  () => [...keys.search, asked.value],
  () => (valid.value ? source(asked.value.model) : async () => ({ items: [], total: 0, done: true })),
);

/** What the number of results per section belongs to. GameBanana only gives them when no section is chosen. */
const scope = computed(() => JSON.stringify([asked.value.term, asked.value.game, asked.value.fields]));
const counts = shallowRef<{ scope: string; sections: SectionCount[] } | null>(null);
const sections = computed(() => (counts.value?.scope === scope.value ? counts.value.sections : []));
const games = shallowRef<Entry[]>([]);
watch(list.sections, (found) => {
  if (!asked.value.model) counts.value = { scope: scope.value, sections: found };
});
watch(
  () => [scope.value, asked.value.model],
  async () => {
    const { model } = asked.value;
    const mine = scope.value;
    if (!valid.value || !model || counts.value?.scope === mine) return;
    // Without the numbers the results are still good.
    const found = await source('')(1).catch(() => null);
    if (mine === scope.value && found?.sections) counts.value = { scope: mine, sections: found.sections };
  },
  { immediate: true },
);
watch(
  () => (!asked.value.model && !asked.value.game && sections.value.some((s) => s.model === 'Game') ? scope.value : ''),
  async (wanted) => {
    games.value = [];
    if (!wanted) return;
    const found = await source('Game')(1).catch(() => null);
    if (wanted === scope.value && found) games.value = found.items.slice(0, 6);
  },
  { immediate: true },
);

const countOf = (model: string) => sections.value.find((s) => s.model === model)?.count ?? 0;
const total = computed(() =>
  Math.max(list.total.value, asked.value.model ? countOf(asked.value.model) : sections.value.reduce((sum, s) => sum + s.count, 0)),
);
const chips = computed(() => {
  const chosen = asked.value.model;
  const shown = sections.value.some((s) => s.model === chosen) || !chosen ? sections.value : [...sections.value, { model: chosen, name: '', count: 0 }];
  return [
    { model: '', name: 'Any', href: hrefOf({ _sModelName: '' }) },
    ...shown
      .map(({ model, count }) => ({ model, count, name: sectionOf(model).name, href: hrefOf({ _sModelName: model }) }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  ];
});

let settled = false;
watch(
  list.state,
  (state) => {
    if (state === 'loading' || settled) return;
    settled = true;
    if (state === 'failed') emit('failed', list.error.value);
    else emit('ready');
  },
  { flush: 'post' },
);

function submit() {
  const term = form.term.trim();
  if (term.length >= SHORTEST) goTo(hrefOf({ _sSearchString: term, _sModelName: form.model, _idGameRow: form.game ? String(form.game.id) : '' }));
}
function toggleField(field: string, on: boolean) {
  const fields = SEARCH_FIELDS.filter((f) => (f === field ? on : asked.value.fields.includes(f)));
  setQuery({ _csvFields: fields.length === SEARCH_FIELDS.length ? null : fields.join() });
}
</script>

<template>
  <div>
    <Artwork v-if="artwork" :key="artwork" :src="artwork" />
    <h1 data-focus tabindex="-1">Search</h1>
    <form class="seek" role="search" aria-label="Search in detail" @submit.prevent="submit">
      <div class="field">
        <Icon name="search" />
        <input v-model="form.term" type="search" placeholder="Search term" aria-label="Search term" autocomplete="off" required :minlength="SHORTEST" />
      </div>
      <select v-model="form.model" aria-label="Section">
        <option value="">Any section</option>
        <option v-for="model in MODELS" :key="model" :value="model">{{ sectionOf(model).name }}</option>
      </select>
      <GamePicker label="Game" hint="Any game" :value="form.game" @pick="form.game = $event" @clear="form.game = null" />
      <button type="submit" class="btn main">Search</button>
      <button type="button" class="btn" :aria-expanded="options" @click="options = !options"><Icon name="sliders-horizontal" />Options</button>
      <div v-if="options" class="checks">
        <label class="toggle">
          Order
          <select class="auto" :value="asked.order" @change="setQuery({ _sOrder: ($event.target as HTMLSelectElement).value })">
            <option v-for="option in ORDERS" :key="option.value" :value="option.value">{{ option.name }}</option>
          </select>
        </label>
        <fieldset>
          <legend>Look in</legend>
          <label v-for="(name, field) in FIELDS" :key="field" class="toggle">
            <input
              type="checkbox"
              :checked="asked.fields.includes(field)"
              :disabled="asked.fields.length === 1 && asked.fields[0] === field"
              @change="toggleField(field, ($event.target as HTMLInputElement).checked)"
            />{{ name }}
          </label>
        </fieldset>
      </div>
    </form>

    <p v-if="!valid" class="nothing">{{ asked.term ? 'Type at least two letters.' : 'Search for mods, games, members and everything else on GameBanana.' }}</p>
    <template v-else>
      <p class="found-line" role="status">
        <template v-if="list.items.value.length || list.state.value === 'done'">
          {{ full(total) }} {{ total === 1 ? 'result' : 'results' }} for "{{ asked.term }}"<template v-if="asked.model"> in {{ sectionOf(asked.model).name }}</template
          ><template v-if="asked.game">, only for {{ form.game?.name ?? 'one game' }}. <a class="link" :href="hrefOf({ _idGameRow: '' })">Search in all games</a></template>
        </template>
      </p>
      <SectionChips v-if="sections.length" :chips="chips" :current="asked.model" />
      <section v-if="games.length" class="block" aria-label="Games">
        <div class="head">
          <h2>Games</h2>
          <a class="link push" :href="hrefOf({ _sModelName: 'Game' })">All {{ full(countOf('Game')) }} games</a>
        </div>
        <div class="covers six"><GameTile v-for="game in games" :key="game.key" :name="game.name" :url="game.url" :banner="game.banner" :icon="game.icon" :sensitive="game.covered ? game.key : undefined" /></div>
      </section>
      <section class="block" aria-label="Results">
        <div v-if="games.length" class="head"><h2>Everything</h2></div>
        <EntryList :list="list" :model="asked.model || undefined" :with-game="!asked.game" :total="total">
          <p class="nothing">Nothing found. Try another word{{ asked.model ? ', another section' : '' }}{{ asked.game ? ', or search in all games' : '' }}.</p>
        </EntryList>
      </section>
    </template>
  </div>
</template>
