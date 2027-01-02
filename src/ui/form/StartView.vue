<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue';
import type { EntryGame } from '../../api/entries';
import { findGames, readGame } from '../../api/games';
import { LATEST_FIRST } from '../../api/profileLists';
import { openLogin } from '../../fallback';
import { claim, dropUnfinished, listUnfinished, type Unfinished } from '../../form/unfinished';
import { type View, viewHref } from '../../mode';
import { sectionOf } from '../../nav/sections';
import { gb } from '../../origin';
import { keys } from '../../queries/keys';
import { account, refreshAccount } from '../account';
import PartFailed from '../browse/PartFailed.vue';
import { useFirstPage } from '../browse/useList';
import { useLoad } from '../browse/useLoad';
import { longAgo } from '../format';
import Icon from '../Icon.vue';
import { submissions, submissionsKey } from '../member/submissions';
import ConfirmButton from '../post/ConfirmButton.vue';
import './form.css';
import { CATEGORIES, categoryHref, formHref, GROUPS, NO_GAME, STEP_NAMES } from './kinds';

const props = defineProps<{ view: Extract<View, { name: 'start' }> }>();
const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();

type Draft = Awaited<ReturnType<typeof listUnfinished>>[number];
type Game = Pick<EntryGame, 'id' | 'name' | 'icon'>;

/** What the tab remembers can be someone else by now, so this waits for GameBanana. */
const sure = ref(false);
const me = computed(() => (sure.value && account.value?.id) || 0);

const unfinished = shallowRef<{ of: number; drafts: Draft[] }>({ of: 0, drafts: [] });
const drafts = computed(() => (me.value && unfinished.value.of === me.value ? unfinished.value.drafts : []));
/** Why one could not be removed, by its id. */
const kept = ref<Record<string, string>>({});
const title = useTemplateRef('title');

async function look(): Promise<void> {
  const of = me.value;
  if (!of || document.visibilityState === 'hidden') return;
  const drafts = await listUnfinished(of);
  if (of === me.value) unfinished.value = { of, drafts };
}
watch([sure, account], () => {
  if (!sure.value || !account.value) return;
  if (!account.value.id) return openLogin();
  look();
});
// It can be changed, posted or removed in another tab.
onMounted(() => document.addEventListener('visibilitychange', look));
onBeforeUnmount(() => document.removeEventListener('visibilitychange', look));

const nameOf = ({ model, values }: Unfinished): string => values.title.trim() || `A ${sectionOf(model).one.toLowerCase()} without a title yet`;
function aboutOf({ at, sent, post: { model, game, step } }: Draft): string {
  const what = `${sectionOf(model).one}${game.name && ` for ${game.name}`}.`;
  if (sent) return `${what} It was on its way ${longAgo(at)}, without an answer.`;
  return `${what} You stopped ${longAgo(at)}${STEP_NAMES[step] ? ` at ${STEP_NAMES[step]}` : ''}.`;
}
async function remove({ id }: Draft): Promise<void> {
  const { of } = unfinished.value;
  const free = await claim(id);
  if (!free) return void (kept.value[id] = 'This is open in another tab. Close it there first.');
  const worked = await dropUnfinished(of, id).finally(free);
  if (!worked) return void (kept.value[id] = 'This browser could not remove it. Try again in a moment.');
  await look();
  await nextTick();
  title.value?.focus();
}

const MOST = 12;
const followed = computed((): Game[] => account.value?.games ?? []);
const { data: posts } = useFirstPage(() => submissionsKey(me.value, LATEST_FIRST), () => submissions(me.value, LATEST_FIRST), () => me.value > 0 && !props.view.game && followed.value.length < MOST);
/** The games of the member. Those that are only known later come last, so nothing moves. */
const own = computed(() => {
  const all = new Map<number, Game>();
  for (const game of [...followed.value, ...(posts.value?.items ?? []).map((post) => post.game)]) if (game && !all.has(game.id)) all.set(game.id, game);
  return [...all.values()].slice(0, MOST);
});

const text = ref('');
/** The name that is asked for, a moment after typing. */
const name = ref('');
let timer: ReturnType<typeof setTimeout> | undefined;
function search(): void {
  clearTimeout(timer);
  name.value = text.value.trim();
}
function onType(): void {
  clearTimeout(timer);
  if (text.value.trim()) timer = setTimeout(search, 250);
  else search();
}
onBeforeUnmount(() => clearTimeout(timer));
const { data: answer, failed: lost, retry: searchAgain } = useLoad(() => findGames(name.value), () => [...keys.search, 'games to choose from', name.value], () => name.value !== '');
/** The last answer stays while the next one is on its way. */
const found = shallowRef<Game[]>([]);
watch(answer, (games) => games && (found.value = games), { immediate: true });
const nothing = computed(() => answer.value?.length === 0);
const shown = computed(() => (!name.value ? own.value : lost.value || nothing.value ? [] : found.value));

const known = computed(() => [...own.value, ...found.value].find(({ id }) => id === props.view.game));
const { data: loaded, failed: unknown, retry: loadAgain } = useLoad((signal) => readGame(props.view.game, signal), () => keys.game(props.view.game), () => props.view.game > 0 && !known.value);
const game = computed((): Game | null => known.value ?? loaded.value);
const withGame = (game: number): string => viewHref({ name: 'start', game });

/** Someone who wants another game goes on in the search. */
const changing = ref(false);
watch(() => props.view.game, (now) => now && (changing.value = false));

const category = ref('');
const categoryLink = computed(() => categoryHref(CATEGORIES.find(([one]) => one === category.value)?.[1], props.view.game));

async function prepare(): Promise<void> {
  try {
    const { id } = await refreshAccount();
    sure.value = true;
    if (!id) return;
    await nextTick();
    emit('ready');
  } catch (error) {
    emit('failed', error);
  }
}
prepare();
</script>

<template>
  <div v-if="account?.id" class="add-page">
    <h1 ref="title" :data-focus="view.game || changing ? undefined : ''" tabindex="-1">Upload</h1>

    <ul v-if="drafts.length" class="add-drafts" aria-label="Unfinished posts">
      <li v-for="draft in drafts" :key="draft.id">
        <Icon name="pencil" />
        <div>
          <b>{{ nameOf(draft.post) }}</b>
          <small>{{ aboutOf(draft) }}</small>
          <p v-if="kept[draft.id]" role="alert">{{ kept[draft.id] }}</p>
        </div>
        <a class="btn" :href="viewHref({ name: 'add', model: draft.post.model, game: draft.post.game.id, draft: draft.id })">Go on<span class="sr"> with {{ nameOf(draft.post) }}</span></a>
        <ConfirmButton class="add-remove" title="Remove" sure="Really remove it?" @click="delete kept[draft.id]" @yes="remove(draft)"><Icon name="trash-2" /><span class="sr">Remove {{ nameOf(draft.post) }}</span></ConfirmButton>
      </li>
    </ul>

    <section class="add-group">
      <h2>Which game is it for?</h2>
      <template v-if="view.game">
        <PartFailed v-if="unknown" what="This game" @retry="loadAgain" />
        <div class="add-chosen">
          <template v-if="game">
            <img v-if="game.icon" :src="game.icon" alt="" />
            <b>{{ game.name }}</b>
          </template>
          <span v-else-if="!unknown" class="muted" role="status">Looking for the game…</span>
          <a class="link" :href="withGame(0)" @click="changing = true">Change<span class="sr"> the game</span></a>
        </div>
      </template>
      <template v-else>
        <form class="add-find" role="search" @submit.prevent="search">
          <Icon name="search" />
          <input v-model="text" type="search" placeholder="Search for a game" aria-label="Search for a game" autocomplete="off" :data-focus="changing ? '' : undefined" @input="onType" />
        </form>
        <template v-if="name">
          <PartFailed v-if="lost" what="Games" @retry="searchAgain" />
          <p v-else-if="nothing" class="add-note" role="status">No game with this name. <a class="link" :href="gb('/games/add')">Add it to GameBanana</a></p>
          <p v-else-if="!answer && !found.length" class="add-note" role="status">Searching…</p>
        </template>
        <p v-else-if="own.length" class="add-label">You posted here or follow it</p>
        <ul v-if="shown.length" class="add-games" :class="{ stale: name && !answer }">
          <li v-for="one in shown" :key="one.id">
            <a :href="withGame(one.id)"><img v-if="one.icon" :src="one.icon" alt="" /><span v-else class="add-no-icon"><Icon name="gamepad-2" /></span><b>{{ one.name }}</b></a>
          </li>
        </ul>
      </template>
    </section>

    <section v-if="view.game" class="add-group">
      <h2 data-focus tabindex="-1">What do you want to add?</h2>
      <template v-for="group in GROUPS" :key="group.title">
        <h3 class="add-label">{{ group.title }}</h3>
        <ul class="add-kinds">
          <li v-for="[model, about] in group.kinds" :key="model">
            <a :href="formHref(model, view.game)"><Icon :name="sectionOf(model).icon" /><span><b>{{ sectionOf(model).one }}</b><small>{{ about }}</small></span></a>
          </li>
        </ul>
      </template>
    </section>

    <section class="add-group">
      <h2>Without a game</h2>
      <ul class="add-chips">
        <li v-for="model in NO_GAME" :key="model">
          <a :href="formHref(model, 0)"><Icon :name="sectionOf(model).icon" />{{ sectionOf(model).one }}</a>
        </li>
      </ul>
      <div v-if="view.game" class="add-category">
        <label>A new category for <select v-model="category" class="auto"><option value="">Choose a section</option><option v-for="[name] in CATEGORIES" :key="name">{{ name }}</option></select></label>
        <a v-if="category" class="btn" :href="categoryLink">Open the form</a>
      </div>
    </section>
  </div>
</template>
