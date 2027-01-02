<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, shallowRef, watch } from 'vue';
import { readGame } from '../../api/games';
import { openLogin } from '../../fallback';
import { claim, filesKept, readUnfinished } from '../../form/unfinished';
import { newId } from '../../form/values';
import { type View, viewHref } from '../../mode';
import { sectionOf } from '../../nav/sections';
import { gb } from '../../origin';
import { keys } from '../../queries/keys';
import { account, refreshAccount } from '../account';
import Crumbs from '../browse/Crumbs.vue';
import { useLoad } from '../browse/useLoad';
import Icon from '../Icon.vue';
import { setAddress, useAddress } from '../views/router';
import AddForm from './AddForm.vue';
import './form.css';
import { aboutOf, type Draft, titleOf } from './kinds';
import { type Begin, isAbout, ownPost } from './useForm';

const props = defineProps<{ view: Extract<View, { name: 'add' }> }>();
const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();

/** Who the post is for. */
const me = ref(0);
type Now = Omit<Begin, 'game'> & { game: number };
const now = shallowRef<Now | null>(null);
/** Why the post of this address is not opened: another tab has it, or the browser does not give it. */
const closed = ref<'' | 'elsewhere' | 'unread'>('');
const hasBegun = ref(false);
/** Other posts of this kind for this game. */
const others = shallowRef<Draft[]>([]);

const game = (() => {
  const known = computed(() => account.value?.games.find(({ id }) => id === props.view.game));
  const { data } = useLoad((signal) => readGame(props.view.game, signal), () => keys.game(props.view.game), () => !known.value);
  return computed(() => {
    const { name = '', icon = '' } = known.value ?? data.value ?? now.value?.found?.post.game ?? {};
    return { id: props.view.game, name, icon };
  });
})();
const begin = computed((): Begin | null => now.value && { ...now.value, game: game.value });

/** Goes up when another post is opened and when the page is left. What is still waiting then has to stop. */
let turn = 0;
let free: (() => void) | null = null;
function letGo(): void {
  free?.();
  free = null;
}
onUnmounted(() => {
  turn++;
  letGo();
});

const TRIES = 5;
const PAUSE = 150;
/** The page that had it can need a moment to let go, such as this one before a reload. */
async function hold(draft: string): Promise<(() => void) | null> {
  for (let i = 1; ; i++) {
    const given = await claim(draft);
    if (given || i === TRIES) return given;
    await new Promise((done) => setTimeout(done, PAUSE));
  }
}

/** Opens what was kept, or a new post without a draft. */
async function open(draft: string): Promise<void> {
  const { model, game } = props.view;
  const mine = ++turn;
  const isLeft = () => mine !== turn;
  now.value = null;
  closed.value = '';
  // What was on screen keeps its last change before another tab can have it.
  await nextTick();
  if (isLeft()) return;
  letGo();
  const of = me.value;
  const given = draft ? await hold(draft) : null;
  if (isLeft()) return given?.();
  if (draft && !given) return void (closed.value = 'elsewhere');
  free = given;

  const read = await readUnfinished(of).catch(() => null);
  if (isLeft()) return;
  if (draft && !read) {
    letGo();
    return void (closed.value = 'unread');
  }
  const all = (read ?? []).filter(({ post }) => post.model === model && post.game.id === game);
  const kept = all.find(({ id }) => id === draft);
  const files = kept ? await filesKept(of, draft) : new Map<string, File>();
  if (isLeft()) return;
  const found = kept ? { post: kept.post, sentAt: kept.sent ? kept.at : 0, files } : null;
  hasBegun.value = found !== null;
  others.value = all;
  if (found) {
    const own = ownPost();
    const isOwn = draft === own.draft;
    return void (now.value = { model, account: of, draft, was: isOwn ? own.was : '', game, found, isOwn });
  }

  letGo();
  const id = newId();
  void claim(id).then((given) => (isLeft() ? given?.() : (free = given)));
  if (draft) setAddress(new URL(address.value.hash, viewHref({ name: 'add', model, game, draft: '' })));
  now.value = { model, account: of, draft: id, was: draft, game, found, isOwn: true };
}
const address = useAddress();

watch(() => props.view, ({ model, game, draft }) => {
  const isSame = now.value?.model === model && now.value.game === game && isAbout(draft, now.value);
  if (me.value && !isSame) void open(draft);
});
/** For who is logged in now. */
function again(): void {
  me.value = account.value?.id || me.value;
  setAddress(new URL(viewHref({ ...props.view, draft: '' })));
  void open('');
}
watch(() => account.value?.id, (id) => id && me.value && id !== me.value && !hasBegun.value && again());

async function prepare(): Promise<void> {
  const mine = turn;
  try {
    const { id } = await refreshAccount();
    if (mine !== turn) return;
    if (!id) return openLogin();
    me.value = id;
    void open(props.view.draft);
    await nextTick();
    emit('ready');
  } catch (error) {
    emit('failed', error);
  }
}
void prepare();

const section = computed(() => sectionOf(props.view.model));
const here = computed(() => viewHref({ ...props.view, draft: '' }));
const crumbs = computed(() => [
  ...(game.value.name ? [{ name: game.value.name, href: viewHref({ name: 'game', id: props.view.game, tab: 'Mod' }) }] : []),
  { name: section.value.name, href: viewHref({ name: 'game', id: props.view.game, tab: props.view.model }) },
  { name: 'Add', href: here.value },
]);
</script>

<template>
  <div v-if="me || account?.id" class="add-page add-form">
    <Crumbs :steps="crumbs" />
    <h1 :data-focus="now ? undefined : ''" tabindex="-1">Add a {{ section.one.toLowerCase() }}</h1>
    <p class="add-for"><span v-if="game.name" class="muted">For {{ game.name }}.</span><a class="link" :href="viewHref({ name: 'start', game: 0 })">Change game</a><a class="link" target="_blank" :href="gb('/rules')">Site rules</a></p>

    <div v-if="closed" class="upd-note" role="alert">
      <p v-if="closed === 'elsewhere'">This post is open in another tab. Go on there, or close it there first.</p>
      <p v-else>This browser could not read your unfinished post just now. It may still be there, so try again or reload the page.</p>
      <button type="button" class="btn" @click="open(view.draft)">Try again</button>
      <button type="button" class="btn" @click="again">Start another post</button>
    </div>
    <template v-else-if="now && begin">
      <p v-if="now.was && !now.found" class="upd-note" role="status">This unfinished post is no longer there, or it belongs to another account of yours. So this is a new one.</p>
      <ul v-if="others.length && !hasBegun" class="add-drafts" aria-label="Unfinished posts">
        <li v-for="one in others" :key="one.id">
          <Icon name="pencil" />
          <div><b>{{ titleOf(one.post) }}</b><small>{{ aboutOf(one) }}</small></div>
          <a class="btn" :href="viewHref({ ...view, draft: one.id })">Go on<span class="sr"> with {{ titleOf(one.post) }}</span></a>
        </li>
      </ul>
      <AddForm :key="now.draft" :begin="begin" @begun="hasBegun = true" @again="again" />
    </template>
  </div>
</template>
