<script setup lang="ts">
import { computed, nextTick, provide, ref, shallowRef, useTemplateRef, watch } from 'vue';
import { loadArtwork } from '../../api/games';
import { gateOf, loadPost, loadRights, type Post } from '../../api/post';
import type { View } from '../../mode';
import { keys } from '../../queries/keys';
import { account, refreshAccount } from '../account';
import Artwork from '../browse/Artwork.vue';
import { isShown, showAnyway } from '../browse/shown';
import { useLoad } from '../browse/useLoad';
import { isMember, POST } from '../post/context';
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
import { useShown } from './useShown';

type PostViewName = Extract<View, { name: 'post' }>;
const props = defineProps<{ view: View }>();
const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();

/** The post in the address. */
const asked = shallowRef(props.view as PostViewName);
const askedKey = () => keys.post(asked.value.model, asked.value.id);
const loaded = useLoad((signal) => loadPost(asked.value.model, asked.value.id, signal), askedKey);
const { data: given } = useLoad((signal) => loadRights(asked.value.model, asked.value.id, signal), () => [...askedKey(), 'rights', account.value?.id], () => isMember.value && loaded.data.value !== null);
const rights = computed(() => (isMember.value ? given.value : null));

const artwork = ref('');
const tab = ref<PostViewName['tab']>('overview');
const top = useTemplateRef('top');
const { shown, start, change } = useShown(loaded, (post) => keys.post(post.model, post.id), { root: top, opened, failed: (error) => emit('failed', error) });

// Everything below is drawn anew for another post, so what it gets is always about the post on screen.
provide(POST, {
  get post() {
    return shown.value!;
  },
  get change() {
    const post = shown.value!;
    return (patch: Partial<Post>) => change(post, patch);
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

const title = computed(() => [overview.value ? '' : TAB_NAMES[tab.value as keyof typeof TAB_NAMES], shown.value?.name, shown.value?.game?.name, 'GameBanana'].filter(Boolean).join(' - '));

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
  (view, before) => {
    if (view.name !== 'post') return;
    const same = before?.name === 'post' && before.model === view.model && before.id === view.id;
    if (!same) {
      shown.value = null;
      artwork.value = '';
      asked.value = view;
    }
    tab.value = view.tab;
    seen.value = overview.value || (same && seen.value);
    if (same && shown.value && view.tab === 'files') jump('files');
  },
  { immediate: true },
);

function opened(): void {
  const { key, game } = shown.value!;
  emit('ready');
  if (tab.value === 'files') jump('files');
  if (game) loadArtwork(game.id).then((src) => shown.value?.key === key && (artwork.value = src));
  if (!account.value) refreshAccount().catch(() => {});
}
start();
watch([() => props.view, title], () => shown.value && (document.title = title.value), { immediate: true });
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
