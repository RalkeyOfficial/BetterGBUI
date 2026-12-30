<script setup lang="ts">
import { computed } from 'vue';
import { type PostTab, viewHref } from '../../mode';
import { sectionOf } from '../../nav/sections';
import { short } from '../format';
import Icon from '../Icon.vue';
import MenuButton from '../MenuButton.vue';
import { usePost } from './context';

const props = defineProps<{ tab: PostTab }>();
const { post } = usePost();

/** The kinds of posts GameBanana keeps a list of issues for. */
const WITH_ISSUES = ['Mod', 'Sound', 'Wip', 'Tool'];
const PEOPLE: PostTab[] = ['likes', 'subscribers', 'collections', 'thankers'];

const current = computed<PostTab>(() => (props.tab === 'files' ? 'overview' : props.tab));
const hrefOf = (tab: PostTab) => viewHref({ name: 'post', model: post.model, id: post.id, tab });
const tabs = computed(() =>
  [
    { tab: 'overview' as const, name: 'Overview', count: 0, there: true },
    { tab: 'updates' as const, name: 'Updates', count: post.updates, there: post.updates > 0 },
    { tab: 'issues' as const, name: 'Issues', count: 0, there: WITH_ISSUES.includes(post.model) },
    { tab: 'todos' as const, name: 'Todos', count: post.todos, there: post.todos > 0 },
    { tab: 'license' as const, name: 'License', count: 0, there: !!post.license },
  ].filter((t) => t.there || t.tab === current.value),
);
const people = computed(() => [
  ...(post.model === 'Idea' ? [] : [{ tab: 'likes' as const, name: 'Likes', count: post.likes }]),
  { tab: 'subscribers' as const, name: 'Subscribers', count: post.subscribers },
  { tab: 'collections' as const, name: 'Collections', count: 0 },
  { tab: 'thankers' as const, name: 'Thankers', count: post.thanks },
]);
const here = computed(() => PEOPLE.includes(current.value));
const hereName = computed(() => people.value.find((p) => p.tab === current.value)?.name ?? '');
</script>

<template>
  <nav class="tabs" :aria-label="`This ${sectionOf(post.model).one.toLowerCase()}`">
    <a v-for="t in tabs" :key="t.tab" :href="hrefOf(t.tab)" :aria-current="t.tab === current ? 'page' : undefined">{{ t.name }}<small v-if="t.count">{{ short(t.count) }}</small></a>
    <MenuButton :class="{ here }" :label="here ? `${hereName}, more people` : 'People'" align="left" fixed>
      <template #button>{{ here ? hereName : 'People' }}<Icon name="chevron-down" class="chevron" /></template>
      <a v-for="p in people" :key="p.tab" :href="hrefOf(p.tab)" :aria-current="p.tab === current ? 'page' : undefined">{{ p.name }}<span v-if="p.count" class="amount">{{ short(p.count) }}</span></a>
    </MenuButton>
  </nav>
</template>
