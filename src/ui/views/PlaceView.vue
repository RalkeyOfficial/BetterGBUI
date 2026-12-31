<script setup lang="ts">
import { computed } from 'vue';
import { apiGet } from '../../api/client';
import { type Item, PLACES } from '../../nav/places';
import { keys } from '../../queries/keys';
import { account } from '../account';
import { useLoad } from '../browse/useLoad';
import ItemRows, { type Row } from '../ItemRows.vue';
import { itemGroups } from './itemGroups';

const props = defineProps<{ place: 'activity' | 'people' | 'status'; items: Item[] | null }>();

// An extra. Without it, the requests are still on the Buddies page.
const { data: overview } = useLoad(
  (signal) => apiGet<{ _aMetadata?: { _nPendingRequestsCount?: number } }>('Member/BuddyOverview', { signal }),
  () => [...keys.member(account.value?.id ?? 0), 'requests', 'waiting'],
  () => props.place === 'people',
);
const requests = computed(() => overview.value?._aMetadata?._nPendingRequestsCount ?? 0);

const groups = computed(() => {
  const list = itemGroups(props.items ?? [], props.place);
  const buddies = props.items?.find((item) => item.key === 'network/buddies');
  if (!requests.value || !buddies) return list;
  const row: Row = {
    key: 'requests',
    name: 'Buddy requests',
    desc: 'Members who want to be your buddy',
    href: `${buddies.href}?selectedTab=1`,
    alert: requests.value,
  };
  return list.map((group, i) => (i ? group : { ...group, rows: [row, ...group.rows] }));
});
</script>

<template>
  <div class="narrow">
    <h1 data-focus tabindex="-1">{{ PLACES[place].title }}</h1>
    <p v-if="!items" class="muted">Loading...</p>
    <template v-for="group in groups" :key="group.title">
      <h2 v-if="group.title">{{ group.title }}</h2>
      <ItemRows :rows="group.rows" />
    </template>
  </div>
</template>
