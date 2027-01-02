<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { allCategories, type Category, loadCategories } from '../../../api/games';
import type { Place } from '../../../form/values';
import { keys } from '../../../queries/keys';
import PartFailed from '../../browse/PartFailed.vue';
import { useLoad } from '../../browse/useLoad';
import Icon from '../../Icon.vue';
import { nameOfWay } from '../useCategory';
import { useForm } from '../useForm';
import { quoted, useLibrary } from './useLibrary';
import { useTyping } from './useTyping';

/** Where people find it. Every category can be chosen, also one with others inside. */
const { values, model, game, category, go } = useForm();
const chosen = category.path;
const last = computed(() => chosen.value.at(-1));

/** Another level someone looks at, while what was chosen stays so. */
const look = shallowRef<Place[] | null>(null);
const level = computed(() => look.value ?? (last.value?.inside ? chosen.value : chosen.value.slice(0, -1)));
const parent = computed(() => level.value.at(-1)?.id ?? 0);
const inGame = () => loadCategories(model, { game: game.id }, 'a_to_z', true);
const { data, failed, retry } = useLoad(
  async () => {
    const of = parent.value;
    // The biggest first helps at the start. Further down, names are easier to scan.
    return { of, kids: of ? await loadCategories(model, { parent: of }, 'a_to_z', true) : [...(await inGame())].sort((a, b) => b.count - a.count) };
  },
  () => keys.kept('tiles of a form', model, game.id, parent.value),
);
type Way = [...Place[], Category];
/** What was there stays until the next level is. */
const shown = shallowRef<{ level: Place[]; ways: Way[] }>({ level: [], ways: [] });
watch([data, level], () => {
  const now = level.value;
  if (data.value?.of === parent.value) shown.value = { level: now, ways: data.value.kids.map((kid): Way => [...now, kid]) };
}, { immediate: true });

const wanted = ref('');
const { asked, type } = useTyping();
/** As many as anyone looks through. */
const MOST = 30;
const all = shallowRef<Way[]>([]);
const searched = ref<'not' | 'busy' | 'done' | 'partly' | 'failed'>('not');
let turn = new AbortController();
onBeforeUnmount(() => turn.abort());
/** GameBanana only gives them level by level. */
async function search(): Promise<void> {
  turn.abort();
  const { signal } = (turn = new AbortController());
  searched.value = 'busy';
  all.value = [];
  try {
    const isAll = await allCategories(model, await inGame(), (paths) => void (signal.aborted || (all.value = [...all.value, ...(paths as Way[])])), signal);
    if (!signal.aborted) searched.value = isAll ? 'done' : 'partly';
  } catch {
    if (!signal.aborted) searched.value = 'failed';
  }
}
watch(asked, (text) => {
  if (text && searched.value === 'not') return void search();
  if (text || searched.value !== 'busy') return;
  turn.abort();
  searched.value = 'not';
});
const nameOf = (way: Way) => (way.at(-1) as Category).name;
const found = computed(() => all.value.filter((way) => nameOf(way).toLowerCase().includes(asked.value.toLowerCase())));
const tiles = computed(() => (asked.value ? found.value.slice(0, MOST) : shown.value.ways).map((way) => ({ way, one: way.at(-1) as Category, where: asked.value ? nameOfWay(way.slice(0, -1)) : '' })));
function stopSearch(): void {
  wanted.value = '';
  type('');
}

const box = useTemplateRef('box');
const grid = useTemplateRef('grid');
/** After a click, until the level it leads to is there. */
let isMoving = false;
/** What had the focus can be gone by then. */
watch([shown, level, failed], async () => {
  if (!isMoving || (shown.value.level !== level.value && !failed.value)) return;
  isMoving = false;
  await nextTick();
  if (!box.value || (box.value.getRootNode() as ShadowRoot).activeElement) return;
  const now = box.value.querySelector<HTMLElement>('.add-tile [aria-pressed="true"]') ?? box.value.querySelector<HTMLElement>('.add-look [aria-current]') ?? box.value.querySelector<HTMLElement>('[aria-current], input');
  now?.focus();
}, { flush: 'post' });
watch([shown, asked], async () => {
  await nextTick();
  const now = asked.value ? null : grid.value?.querySelector<HTMLElement>('.is-chosen');
  if (grid.value) grid.value.scrollTop = now ? now.offsetTop - 120 : 0;
}, { immediate: true });

function choose(way: Place[]): void {
  isMoving = true;
  look.value = null;
  category.choose(way);
  stopSearch();
}
function lookAt(way: Place[]): void {
  isMoving = true;
  look.value = way.at(-1)?.id === last.value?.id ? null : way;
  stopSearch();
}

// Only for who chose some of GameBanana's tags before.
const { strangers } = useLibrary(() => values.value.library.length > 0);
</script>

<template>
  <div ref="box">
    <div class="add-cat-top">
      <nav v-if="chosen.length" class="add-path" aria-label="Chosen category">
        <button type="button" @click="lookAt([])">All</button>
        <template v-for="(one, i) in chosen" :key="one.id"><Icon name="chevron-right" /><button type="button" :aria-current="i === chosen.length - 1 || undefined" @click="lookAt(chosen.slice(0, i + 1))">{{ one.name }}</button></template>
      </nav>
      <div class="add-find">
        <Icon name="search" />
        <input v-model="wanted" type="search" placeholder="Search all categories" aria-label="Search all categories" autocomplete="off" @input="type(wanted)" />
      </div>
    </div>
    <template v-if="asked">
      <PartFailed v-if="searched === 'failed'" what="The categories" @retry="search" />
      <p v-else-if="searched === 'partly'" class="muted add-cat-say">Some categories could not be loaded, so they are not in here. <button type="button" class="link" @click="search">Try again</button></p>
    </template>
    <template v-else>
      <div v-if="look" class="add-look">
        <span class="muted">Looking in</span>
        <nav class="add-path" aria-label="Looking in">
          <button type="button" :aria-current="!look.length || undefined" @click="lookAt([])">All</button>
          <template v-for="(one, i) in look" :key="one.id"><Icon name="chevron-right" /><button type="button" :aria-current="i === look.length - 1 || undefined" @click="lookAt(look.slice(0, i + 1))">{{ one.name }}</button></template>
        </nav>
        <button v-if="look.length" type="button" class="btn" @click="choose(look)">Choose {{ look.at(-1)!.name }}</button>
        <button v-if="last" type="button" class="link" @click="lookAt(chosen)">Back to {{ last.name }}</button>
      </div>
      <p v-else-if="last?.inside" class="muted add-cat-say">You can leave it at {{ last.name }}, or choose one inside it if that fits better.</p>
      <PartFailed v-if="failed" what="The categories" @retry="retry" />
      <p v-else-if="!data && !shown.ways.length" class="muted" role="status">Loading the categories…</p>
      <p v-else-if="data && !shown.ways.length" class="muted">There are no categories here yet.</p>
    </template>
    <ul v-if="tiles.length && (asked || !failed)" ref="grid" class="add-tiles" :class="{ 'is-found': asked, stale: !asked && shown.level !== level }">
      <li v-for="{ way, one, where } in tiles" :key="one.id" class="add-tile" :class="{ 'is-chosen': one.id === values.category }">
        <button type="button" :aria-pressed="one.id === values.category" @click="choose(way)">
          <img v-if="one.icon" :src="one.icon" alt="" loading="lazy" /><i v-else />
          <span><b>{{ one.name }}</b><small v-if="where">{{ where }}</small></span>
        </button>
        <button v-if="one.inside" type="button" class="add-inside" :title="`${one.inside} inside`" :aria-label="`Look inside ${one.name}`" @click="lookAt(way)">{{ one.inside }}<Icon name="chevron-right" /></button>
      </li>
    </ul>
    <template v-if="asked">
      <p v-if="searched === 'busy'" class="muted add-cat-say" role="status">Looking through all categories…</p>
      <p v-else-if="!found.length && searched !== 'failed'" class="muted" role="status">No category with this name.</p>
      <p v-if="found.length > MOST" class="muted add-cat-say">And {{ found.length - MOST }} more. Type more of the name to find yours.</p>
    </template>
    <p v-if="strangers.length" role="status" class="add-tip add-cat-tags"><Icon name="lightbulb" /><span>Your tag{{ strangers.length === 1 ? '' : 's' }} {{ quoted(strangers) }} {{ strangers.length === 1 ? 'belongs' : 'belong' }} to another category. <button type="button" class="link" @click="go('tags')">Look at your tags</button></span></p>
  </div>
</template>
