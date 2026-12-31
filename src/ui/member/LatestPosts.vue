<script setup lang="ts">
import { computed } from 'vue';
import { unsigned } from '../../api/lists';
import { latest } from '../../api/profileLists';
import { viewHref } from '../../mode';
import { gb } from '../../origin';
import EntryTile from '../browse/EntryTile.vue';
import PartFailed from '../browse/PartFailed.vue';
import SectionChips from '../browse/SectionChips.vue';
import { useLoad } from '../browse/useLoad';
import Icon from '../Icon.vue';
import { useMember } from './context';
import ProfilePart from './ProfilePart.vue';
import { sectionChips } from './sectionChips';

const { profile, numbers, counts } = useMember();
const { data, failed, retry } = useLoad(() => unsigned(latest(profile.id))(1));
const total = computed(() => numbers.value?.submissions ?? profile.numbers.submissions ?? data.value?.total);
const chips = computed(() => sectionChips(profile.id, counts.value));
const href = viewHref({ name: 'member', id: profile.id, tab: 'submissions', part: '' });
</script>

<template>
  <ProfilePart title="Submissions" :count="total" :href="total ? href : undefined">
    <SectionChips v-if="chips.length > 1" :chips="chips" current="none" />
    <PartFailed v-if="failed" what="The submissions" @retry="retry" />
    <p v-else-if="!data" class="muted" role="status">Loading…</p>
    <div v-else-if="data.items.length" class="tiles"><EntryTile v-for="entry in data.items" :key="entry.key" :entry="entry" with-game /></div>
    <template v-else-if="profile.own">
      <p class="muted">You have not posted anything yet.</p>
      <p class="first-post"><a class="btn" :href="gb('/add')"><Icon name="upload" />Upload something</a></p>
    </template>
    <p v-else class="muted">No submissions yet.</p>
  </ProfilePart>
</template>
