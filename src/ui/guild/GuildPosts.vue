<script setup lang="ts">
import { computed } from 'vue';
import { viewHref } from '../../mode';
import EntryTile from '../browse/EntryTile.vue';
import PartFailed from '../browse/PartFailed.vue';
import SectionChips from '../browse/SectionChips.vue';
import ProfilePart from '../member/ProfilePart.vue';
import { sectionChips } from '../member/sectionChips';
import { useGuild } from './context';

const { guild, counts, posted } = useGuild();
const { data, failed, retry } = posted;
const hrefOf = (part: string) => viewHref({ name: 'guild', model: 'Studio', id: guild.id, tab: 'submissions', part });
const items = computed(() => data.value?.items.slice(0, 8) ?? []);
const chips = computed(() => sectionChips(counts.value, hrefOf));
</script>

<template>
  <ProfilePart title="Submissions" :count="data?.total" :href="items.length ? hrefOf('') : undefined">
    <SectionChips v-if="chips.length > 1" :chips="chips" current="none" />
    <PartFailed v-if="failed" what="The submissions" @retry="retry" />
    <p v-else-if="!data" class="muted" role="status">Loading…</p>
    <div v-else-if="items.length" class="tiles"><EntryTile v-for="entry in items" :key="entry.key" :entry="entry" with-game /></div>
    <p v-else class="muted">No submissions yet.</p>
  </ProfilePart>
</template>
