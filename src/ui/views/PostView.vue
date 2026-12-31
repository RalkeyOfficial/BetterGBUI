<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, provide, ref, shallowReactive, shallowRef, useTemplateRef, watch } from 'vue';
import { loadArtwork } from '../../api/games';
import { gateOf, loadPost, loadRights, type Post, type Rights } from '../../api/post';
import type { View } from '../../mode';
import { account, refreshAccount } from '../account';
import Artwork from '../browse/Artwork.vue';
import { isShown, showAnyway } from '../browse/shown';
import { POST } from '../post/context';
import PostCollections from '../post/PostCollections.vue';
import PostGate from '../post/PostGate.vue';
import PostHead from '../post/PostHead.vue';
import PostIssues from '../post/PostIssues.vue';
import PostLicense from '../post/PostLicense.vue';
import PostOverview from '../post/PostOverview.vue';
import PostPeople from '../post/PostPeople.vue';
import PostTabs from '../post/PostTabs.vue';
import PostTodos from '../post/PostTodos.vue';
import PostUpdates from '../post/PostUpdates.vue';
import '../post/post.css';
import { toast } from '../post/toast';

type PostViewName = Extract<View, { name: 'post' }>;
const props = defineProps<{ view: View }>();
const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();

const shown = shallowRef<Post | null>(null);
const rights = shallowRef<Rights | null>(null);
const artwork = ref('');
const tab = ref<PostViewName['tab']>('overview');
const top = useTemplateRef('top');
let turn = 0;
/** Whether "Loading" has the focus, which the title should then get. */
const waiting = () => !!top.value && (top.value.getRootNode() as ShadowRoot).activeElement === top.value.querySelector('[data-focus]');
onBeforeUnmount(() => turn++);

// Everything below is drawn anew for another post, so this one is always about the post on screen.
provide(POST, {
  get post() {
    return shown.value!;
  },
  rights,
});

const pageKey = computed(() => `page ${shown.value?.key}`);
const gate = computed(() => {
  const closed = shown.value && gateOf(shown.value);
  return closed === 'warned' && isShown(pageKey.value) ? null : closed;
});
/** Of these, GameBanana gives only the name. */
const nameOnly = computed(() => gate.value !== null && !['hidden', 'warned'].includes(gate.value));

const TAB_NAMES = { updates: 'Updates', issues: 'Issues', todos: 'Todos', license: 'License', likes: 'Likes', subscribers: 'Subscribers', collections: 'Collections', thankers: 'Thankers' };
const overview = computed(() => tab.value === 'overview' || tab.value === 'files');
/** Once opened, the overview stays, so a text someone is writing there is not lost. */
const seen = ref(false);

function name(): void {
  document.title = [overview.value ? '' : TAB_NAMES[tab.value as keyof typeof TAB_NAMES], shown.value?.name, shown.value?.game?.name, 'GameBanana'].filter(Boolean).join(' - ');
}

async function open(model: string, id: number): Promise<void> {
  const mine = ++turn;
  shown.value = null;
  rights.value = null;
  artwork.value = '';
  try {
    const post = shallowReactive(await loadPost(model, id));
    if (mine !== turn) return;
    const focus = waiting();
    shown.value = post;
    if (focus) nextTick(() => top.value?.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true }));
    emit('ready');
    name();
    if (post.game) loadArtwork(post.game.id).then((src) => mine === turn && (artwork.value = src));
    if ((account.value ?? (await refreshAccount())).loggedIn) {
      const found = await loadRights(model, id).catch(() => null);
      if (mine === turn) rights.value = found;
    }
  } catch (error) {
    if (mine === turn && !shown.value) emit('failed', error);
  }
}

async function jump(part: string): Promise<void> {
  await nextTick();
  top.value?.querySelector(`[data-part="${part}"]`)?.scrollIntoView();
}

function onClick(event: MouseEvent): void {
  const part = (event.target as Element).closest<HTMLElement>('[data-jump]')?.dataset.jump;
  if (part) jump(part);
}

watch(
  () => props.view as PostViewName,
  async (view, before) => {
    if (view.name !== 'post') return;
    const same = before?.name === 'post' && before.model === view.model && before.id === view.id;
    tab.value = view.tab;
    seen.value = overview.value || (same && seen.value);
    if (!same) await open(view.model, view.id);
    else if (shown.value) name();
    if (props.view === view && view.tab === 'files') jump('files');
  },
  { immediate: true },
);
</script>

<template>
  <div v-if="!shown" ref="top"><p class="nothing" role="status" data-focus tabindex="-1">Loading…</p></div>
  <div v-else :key="shown.key" ref="top" class="post" @click="onClick">
    <Artwork v-if="artwork" :key="artwork" :src="artwork" tall />
    <header v-if="nameOnly" class="post-head"><h1 data-focus tabindex="-1">{{ shown.name }}</h1></header>
    <PostHead v-else :gated="gate !== null" />
    <PostGate v-if="gate" :gate="gate" @show="showAnyway(pageKey)" />
    <template v-else>
      <PostTabs :tab="tab" />
      <PostOverview v-if="seen" v-show="overview" />
      <PostUpdates v-if="tab === 'updates'" />
      <PostTodos v-else-if="tab === 'todos'" />
      <PostIssues v-else-if="tab === 'issues'" />
      <PostLicense v-else-if="tab === 'license'" />
      <PostCollections v-else-if="tab === 'collections'" />
      <PostPeople v-else-if="tab === 'likes' || tab === 'subscribers' || tab === 'thankers'" :kind="tab" />
    </template>
    <p v-if="toast" class="toast" role="status">{{ toast }}</p>
  </div>
</template>
