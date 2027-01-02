<script lang="ts">
import { ref } from 'vue';
import type { CategoryOrder } from '../../api/games';

// Kept while the visitor moves through categories and games.
const chosenOrder = ref<CategoryOrder | ''>('');
const withEmpty = ref(false);
</script>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue';
import { allCategories, type Category, loadCategories, rememberPath } from '../../api/games';
import { viewHref } from '../../mode';
import { sectionOf } from '../../nav/sections';
import { gb } from '../../origin';
import { keys } from '../../queries/keys';
import { short } from '../format';
import Icon from '../Icon.vue';
import { goTo } from '../views/router';
import PartFailed from './PartFailed.vue';
import { useLoad } from './useLoad';

const props = defineProps<{
  game: number;
  model: string;
  /** The chosen category, after the ones it is part of. */
  path: Category[];
  /** Everything in the section. */
  total: number;
}>();

const ORDERS: { value: CategoryOrder; name: string }[] = [
  { value: 'a_to_z', name: 'A to Z' },
  { value: 'count', name: 'Count' },
];

const name = computed(() => sectionOf(props.model).name.toLowerCase());
const last = computed(() => props.path.at(-1));
/** The categories that are open. The chosen one only when it has something inside. */
const open = computed(() => (last.value?.inside ? props.path : props.path.slice(0, -1)));
const here = computed(() => open.value.at(-1));
// The biggest first helps at the start. Further down, names are easier to scan.
const order = computed(() => chosenOrder.value || (props.model === 'Mod' && !props.path.length ? 'count' : 'a_to_z'));

/** One list of categories for each level that is open, with the chosen ones always in it. */
const levels = useLoad(
  async () => {
    const { path } = props;
    const parents = [null, ...open.value];
    const found = await Promise.all(
      parents.map((parent) =>
        loadCategories(props.model, parent ? { parent: parent.id } : { game: props.game }, order.value, withEmpty.value),
      ),
    );
    return found.map((level, i) => (!path[i] || level.some((c) => c.id === path[i]!.id) ? level : [...level, path[i]!]));
  },
  () => keys.kept('levels', props.model, props.game, props.path.map((c) => c.id).join(), order.value, withEmpty.value),
);
// The previous categories stay on screen until the next ones are there.
const known = shallowRef<Category[][]>([]);
watch(levels.data, (now) => now && (known.value = now), { immediate: true });
const kids = computed(() => known.value[open.value.length] ?? []);

watch(kids, (now) => now.forEach((kid) => rememberPath(props.model, [...open.value, kid])), { immediate: true });
watch(open, (now) => now.forEach((_, i) => rememberPath(props.model, now.slice(0, i + 1))), { immediate: true });

const href = (path: Category[]) =>
  viewHref(path.length ? { name: 'category', model: props.model, id: path.at(-1)!.id } : { name: 'game', id: props.game, tab: props.model });

const wanted = ref('');
const everything = shallowRef<Category[][]>([]);
const searching = ref(false);
/** Stops the search through all categories. */
let turn = new AbortController();
onBeforeUnmount(() => turn.abort());
const text = computed(() => wanted.value.trim().toLowerCase());
const canFind = computed(() => text.value || kids.value.length > 12 || (!here.value && kids.value.some((c) => c.inside)));
const matches = (category: Category) => category.name.toLowerCase().includes(text.value) && (category.count > 0 || withEmpty.value);
const shownKids = computed(() => (text.value ? kids.value.filter(matches) : kids.value));
const found = computed(() => everything.value.filter((path) => matches(path.at(-1)!)));

watch(
  () => [props.model, props.game, here.value?.id],
  () => {
    turn.abort();
    searching.value = false;
    wanted.value = '';
    everything.value = [];
  },
);
/** From the top it looks through every level, which GameBanana only gives piece by piece. */
const deep = computed(() => text.value.length > 1 && !here.value);
watch(deep, async (now) => {
  if (!now || searching.value || everything.value.length) return;
  searching.value = true;
  const { signal } = (turn = new AbortController());
  await new Promise((resolve) => setTimeout(resolve, 300));
  if (signal.aborted) return;
  if (!deep.value) return void (searching.value = false);
  const { model, game } = props;
  try {
    const roots = await loadCategories(model, { game }, 'a_to_z', true);
    if (signal.aborted) return;
    await allCategories(
      model,
      roots,
      (paths) => {
        paths.forEach((path) => rememberPath(model, path));
        everything.value = [...everything.value, ...paths];
      },
      signal,
    );
  } catch {
    if (!signal.aborted) everything.value = kids.value.map((category) => [category]);
  }
  if (!signal.aborted) searching.value = false;
});

const column = useTemplateRef('column');
watch(
  kids,
  async () => {
    await nextTick();
    const current = column.value?.querySelector<HTMLElement>('.kids [aria-current]');
    if (column.value) column.value.scrollTop = current ? current.offsetTop - 120 : 0;
  },
  { flush: 'post' },
);

const valueOf = (event: Event) => (event.target as HTMLSelectElement).value;
</script>

<template>
  <nav ref="column" class="cats" aria-label="Categories">
    <div class="head">
      <h2>Categories</h2>
      <select class="push" aria-label="Order of the categories" :value="order" @change="chosenOrder = valueOf($event) as CategoryOrder">
        <option v-for="option in ORDERS" :key="option.value" :value="option.value">{{ option.name }}</option>
      </select>
    </div>
    <a v-if="here" class="up" :href="href(open.slice(0, -1))"><Icon name="arrow-left" /><span>{{ open.at(-2)?.name ?? `All ${name}` }}</span></a>
    <a :href="href(open)" :aria-current="last === here ? 'page' : undefined">
      <img v-if="here?.icon" :src="here.icon" alt="" /><span>All {{ here?.name ?? name }}</span><small>{{ short(here?.count ?? total) }}</small>
    </a>
    <form v-if="canFind" class="field" role="search" @submit.prevent>
      <Icon name="search" />
      <input v-model="wanted" type="search" :placeholder="here ? `Find in ${here.name}` : 'Find a category'" :aria-label="here ? `Find in ${here.name}` : 'Find a category'" autocomplete="off" />
    </form>
    <PartFailed v-if="levels.failed.value" what="The categories" @retry="levels.retry" />
    <div v-else-if="deep" class="kids found">
      <a v-for="way in found" :key="way.at(-1)!.id" :href="href(way)">
        <img v-if="way.at(-1)!.icon" :src="way.at(-1)!.icon" alt="" loading="lazy" />
        <span>{{ way.at(-1)!.name }}<em v-if="way.length > 1">{{ way.slice(0, -1).map((c) => c.name).join(', ') }}</em></span>
        <small>{{ short(way.at(-1)!.count) }}</small>
      </a>
      <p v-if="searching" role="status">Looking through all categories…</p>
      <p v-else-if="!found.length" role="status">No category with this name.</p>
    </div>
    <div v-else class="kids">
      <a v-for="kid in shownKids" :key="kid.id" :href="href([...open, kid])" :aria-current="kid.id === last?.id && last !== here ? 'page' : undefined">
        <img v-if="kid.icon" :src="kid.icon" alt="" loading="lazy" /><span>{{ kid.name }}</span><small>{{ short(kid.count) }}</small>
        <Icon v-if="kid.inside" name="chevron-right" :title="`${kid.inside} categories inside`" />
      </a>
      <p v-if="text && !shownKids.length" role="status">No category with this name.</p>
    </div>
    <label class="toggle"><input v-model="withEmpty" type="checkbox" />Show empty</label>
    <p v-if="last"><a class="quiet" :href="gb(`/support/add?s=${model}Category.${last.id}`)">Report this category</a></p>
  </nav>

  <div class="cat-selects">
    <template v-for="(level, i) in known" :key="i">
      <select
        v-if="level.length"
        :aria-label="i ? `Part of ${path[i - 1]?.name}` : 'Category'"
        :value="path[i]?.id ?? ''"
        @change="goTo(href([...path.slice(0, i), ...level.filter((c) => String(c.id) === valueOf($event))]))"
      >
        <option value="">All {{ i ? path[i - 1]?.name : 'categories' }}</option>
        <option v-for="c in level" :key="c.id" :value="c.id">{{ c.name }} ({{ short(c.count) }})</option>
      </select>
    </template>
  </div>
</template>
