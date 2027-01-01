<script setup lang="ts">
import { computed, ref } from 'vue';
import { type Analytics, analyticsOf } from '../../api/analytics';
import { sectionOf } from '../../nav/sections';
import { gb } from '../../origin';
import { account } from '../account';
import Icon from '../Icon.vue';
import type { IconName } from '../icons';
import MenuButton from '../MenuButton.vue';
import UpdateBox from '../posting/UpdateBox.vue';
import { has, kindOf, usePost } from './context';

const { post, rights } = usePost();
const slug = computed(() => sectionOf(post.model).slug);

const mayUpdate = computed(() => has(rights.value, 'Update_Add'));
/** Only people with a permit for a post can update one of someone else. */
const mayEdit = computed(() => post.own || mayUpdate.value);
const adding = ref(false);
const isAdmin = computed(() => post.own || has(rights.value, 'Withhold', 'Unwithhold', 'Trash', 'Untrash'));

const PAGES: { path: string; name: string; icon: IconName }[] = [
  { path: 'ownershipreqs', name: 'Ownership requests', icon: 'user-plus' },
  { path: 'pointslog', name: 'Points log', icon: 'hand-coins' },
  { path: 'permits', name: 'Permits', icon: 'user-check' },
  { path: 'withhold', name: 'Withhold', icon: 'pause' },
  { path: 'tickets', name: 'Tickets', icon: 'flag' },
  { path: 'history', name: 'History', icon: 'clock' },
];
const admin = (path: string) => gb(`/${slug.value}/admin/${path}/${post.id}`);

const kept = ref<Analytics | null>(null);
/** Nothing changes when GameBanana does not answer: its own page then says what is wrong. */
function askAnalytics() {
  if (!kept.value) analyticsOf(post.model, post.id).then((answer) => (kept.value = answer), () => {});
}

const analytics = computed<{ icon: IconName; note: string; href?: string }>(() => {
  if (kept.value === 'empty') return { icon: 'activity', note: 'On, but nothing is recorded yet' };
  if (kept.value !== 'off') return { icon: 'activity', note: 'Views, downloads and more per day', href: admin('analytics') };
  if (post.own && account.value && !account.value.prefs.unlocks.includes('analytics'))
    return { icon: 'lock', note: 'Locked. Costs points, or comes with Ripe', href: gb(`/members/settings/unlocks/${account.value.id}#analytics`) };
  if (mayEdit.value) return { icon: 'activity', note: 'Off. Turn them on under Settings when you edit', href: gb(`/${slug.value}/edit/${post.id}`) };
  return { icon: 'activity', note: `Off for this ${kindOf(post.model)}` };
});
</script>

<template>
  <button v-if="mayUpdate" type="button" class="btn" @click="adding = true"><Icon name="refresh-cw" />Add update</button>
  <a v-if="mayEdit" class="btn" :href="gb(`/${slug}/edit/${post.id}`)"><Icon name="pencil" />Edit</a>
  <MenuButton v-if="isAdmin" label="Admin" fixed @open="askAnalytics">
    <template #button><Icon name="settings" />Admin<Icon name="chevron-down" class="chevron" /></template>
    <a v-for="page in PAGES" :key="page.path" :href="admin(page.path)"><Icon :name="page.icon" />{{ page.name }}</a>
    <a class="noted" :class="{ off: kept === 'off' || kept === 'empty' }" :href="analytics.href"><Icon :name="analytics.icon" /><span>Analytics<small>{{ analytics.note }}</small></span></a>
    <hr />
    <a class="danger" :href="admin('trash')"><Icon name="trash-2" />Trash</a>
  </MenuButton>
  <!-- Another account gets its own. -->
  <UpdateBox v-if="adding && mayUpdate" :key="account!.id!" @close="adding = false" />
</template>
