<script setup lang="ts">
import { computed, ref } from 'vue';
import { apiGet } from '../../api/client';
import type { SubmissionLinks, SubmissionsMenu } from '../../api/types';
import { type Item, PLACES } from '../../nav/places';
import { gb } from '../../origin';
import ItemRows, { type Row } from '../ItemRows.vue';
import { itemGroups } from './itemGroups';

const props = defineProps<{ items: Item[] | null; memberId: number }>();

const menu = ref<SubmissionsMenu | 'loading' | 'failed'>('loading');
apiGet<SubmissionsMenu>('Member/Navigator/Submissions').then(
  (answer) => (menu.value = answer),
  () => (menu.value = 'failed'),
);

const toRows = (links: SubmissionLinks | undefined): Row[] =>
  Object.values(links ?? {})
    .filter((link) => link?._sUrl)
    .map((link) => ({ key: link._sUrl, name: link._sPluralTitle, href: gb(link._sUrl), amount: link._nSubmissionCount }));

const types = computed(() =>
  typeof menu.value === 'string'
    ? []
    : [menu.value._aSubmissionLinks, menu.value._aSubcontentSubmissionLinks, menu.value._aCategorySubmissionLinks].flatMap(toRows),
);

const own = (name: string) => gb(`/members/submissions/${name}/${props.memberId}`);
const more = computed<Row[]>(() => [
  {
    key: 'collections',
    name: 'Collections',
    href: own('collections'),
    amount: typeof menu.value === 'string' ? null : menu.value._nCollectionsCount,
  },
  { key: 'contributions', name: 'Contributions', href: own('contributions') },
  { key: 'bitpit', name: 'Bitpit', href: own('bitpit') },
  { key: 'stamps', name: 'Stamps', href: own('stamps') },
]);
</script>

<template>
  <div class="narrow">
    <h1 data-focus tabindex="-1">{{ PLACES.uploads.title }}</h1>
    <p v-if="!items" class="muted">Loading...</p>
    <ItemRows v-for="group in itemGroups(items ?? [], 'uploads')" :key="group.title" :rows="group.rows" />
    <p v-if="menu === 'failed'" class="muted spaced">Your submission types could not be loaded.</p>
    <template v-else-if="menu === 'loading' || types.length">
      <h2>By type</h2>
      <p v-if="menu === 'loading'" class="muted">Loading...</p>
      <ItemRows v-else :rows="types" />
    </template>
    <h2>More</h2>
    <ItemRows :rows="more" />
  </div>
</template>
