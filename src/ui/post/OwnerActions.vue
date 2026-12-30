<script setup lang="ts">
import { computed } from 'vue';
import { sectionOf } from '../../nav/sections';
import { gb, original } from '../../origin';
import Icon from '../Icon.vue';
import type { IconName } from '../icons';
import MenuButton from '../MenuButton.vue';
import { has, usePost } from './context';

const { post, rights } = usePost();
const slug = computed(() => sectionOf(post.model).slug);

const mayUpdate = computed(() => has(rights.value, 'Update_Add'));
/** Only people with a permit for a post can update one of someone else. */
const mayEdit = computed(() => post.own || mayUpdate.value);
const isAdmin = computed(() => post.own || has(rights.value, 'Withhold', 'Unwithhold', 'Trash', 'Untrash'));

const PAGES: { path: string; name: string; icon: IconName }[] = [
  { path: 'ownershipreqs', name: 'Ownership requests', icon: 'user-plus' },
  { path: 'pointslog', name: 'Points log', icon: 'hand-coins' },
  { path: 'permits', name: 'Permits', icon: 'user-check' },
  { path: 'withhold', name: 'Withhold', icon: 'pause' },
  { path: 'tickets', name: 'Tickets', icon: 'flag' },
  { path: 'history', name: 'History', icon: 'clock' },
  { path: 'analytics', name: 'Analytics', icon: 'activity' },
];
const admin = (path: string) => gb(`/${slug.value}/admin/${path}/${post.id}`);
</script>

<template>
  <a v-if="mayUpdate" class="btn" :href="original(`/${slug}/updates/${post.id}`)"><Icon name="refresh-cw" />Add update</a>
  <a v-if="mayEdit" class="btn" :href="gb(`/${slug}/edit/${post.id}`)"><Icon name="pencil" />Edit</a>
  <MenuButton v-if="isAdmin" label="Admin" fixed>
    <template #button><Icon name="settings" />Admin<Icon name="chevron-down" class="chevron" /></template>
    <a v-for="page in PAGES" :key="page.path" :href="admin(page.path)"><Icon :name="page.icon" />{{ page.name }}</a>
    <hr />
    <a class="danger" :href="admin('trash')"><Icon name="trash-2" />Trash</a>
  </MenuButton>
</template>
