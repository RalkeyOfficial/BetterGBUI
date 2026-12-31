<script setup lang="ts">
import { computed, watch } from 'vue';
import { issueList } from '../../api/postLists';
import { type PostTab, viewHref } from '../../mode';
import { sectionOf } from '../../nav/sections';
import { keys } from '../../queries/keys';
import { useFirstPage } from '../browse/useList';
import { short } from '../format';
import Icon from '../Icon.vue';
import MenuButton from '../MenuButton.vue';
import { has, usePost } from './context';
import { useOpenTodos } from './openTodos';

const props = defineProps<{ tab: PostTab }>();
const { post, rights } = usePost();

/** The kinds of posts GameBanana keeps a list of issues for. */
const WITH_ISSUES = ['Mod', 'Sound', 'Wip', 'Tool'];
const PEOPLE: PostTab[] = ['likes', 'subscribers', 'collections', 'thankers'];

// Without these numbers the tabs still work.
const { data: open } = useOpenTodos(post);
const done = computed(() => open.value && Math.max(0, post.todos - open.value.total));
const { data: issues } = useFirstPage(() => [...keys.post(post.model, post.id), 'issues', 0], () => issueList(post.model, post.id), () => WITH_ISSUES.includes(post.model));
watch(issues, (page) => page && (post.issues ||= page.total), { immediate: true });

const current = computed<PostTab>(() => (props.tab === 'files' ? 'overview' : props.tab));
const hrefOf = (tab: PostTab) => viewHref({ name: 'post', model: post.model, id: post.id, tab });
const tabs = computed(() =>
  [
    { tab: 'overview' as const, name: 'Overview', count: '', there: true },
    { tab: 'updates' as const, name: 'Updates', count: post.updates ? short(post.updates) : '', there: post.updates > 0 || has(rights.value, 'Update_Add') },
    { tab: 'issues' as const, name: 'Issues', count: post.issues ? short(post.issues) : '', there: WITH_ISSUES.includes(post.model) },
    { tab: 'todos' as const, name: 'Todos', count: !post.todos ? '' : done.value === null ? short(post.todos) : `${done.value}/${post.todos}`, there: post.todos > 0 || has(rights.value, 'Todo_Add') },
    { tab: 'license' as const, name: 'License', count: '', there: !!post.license },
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
    <a v-for="t in tabs" :key="t.tab" :href="hrefOf(t.tab)" :aria-current="t.tab === current ? 'page' : undefined">{{ t.name }}<small v-if="t.count">{{ t.count }}</small></a>
    <MenuButton :class="{ here }" :label="here ? `${hereName}, more people` : 'People'" align="left" fixed>
      <template #button>{{ here ? hereName : 'People' }}<Icon name="chevron-down" class="chevron" /></template>
      <a v-for="p in people" :key="p.tab" :href="hrefOf(p.tab)" :aria-current="p.tab === current ? 'page' : undefined">{{ p.name }}<span v-if="p.count" class="amount">{{ short(p.count) }}</span></a>
    </MenuButton>
  </nav>
</template>
