<script setup lang="ts">
import { computed } from 'vue';
import { unsigned } from '../../api/lists';
import { latest } from '../../api/profileLists';
import { viewHref } from '../../mode';
import { gb } from '../../origin';
import { keys } from '../../queries/keys';
import EntryTile from '../browse/EntryTile.vue';
import PartFailed from '../browse/PartFailed.vue';
import SectionChips from '../browse/SectionChips.vue';
import { useLoad } from '../browse/useLoad';
import Icon from '../Icon.vue';
import { useMember } from './context';
import ProfilePart from './ProfilePart.vue';
import { sectionChips } from './sectionChips';

const { profile, counts, posted } = useMember();
const { data, failed, retry } = useLoad((signal) => unsigned(latest(profile.id))(1, signal), () => [...keys.member(profile.id), 'latest']);
/** What is withheld is only in the list of everything. */
const items = computed(() => (data.value?.items.length ? data.value.items : posted.value?.items.slice(0, 8) ?? []));
const hrefOf = (part: string) => viewHref({ name: 'member', id: profile.id, tab: 'submissions', part });
const chips = computed(() => sectionChips(counts.value, hrefOf));
const href = hrefOf('');
</script>

<template>
  <ProfilePart title="Submissions" :count="posted?.total" :href="items.length ? href : undefined">
    <SectionChips v-if="chips.length > 1" :chips="chips" current="none" />
    <PartFailed v-if="failed" what="The submissions" @retry="retry" />
    <p v-else-if="!data || (!items.length && posted === undefined)" class="muted" role="status">Loading…</p>
    <div v-else-if="items.length" class="tiles"><EntryTile v-for="entry in items" :key="entry.key" :entry="entry" with-game /></div>
    <template v-else-if="profile.own">
      <p class="muted">You have not posted anything yet.</p>
      <p class="first-post"><a class="btn" :href="gb('/add')"><Icon name="upload" />Upload something</a></p>
    </template>
    <p v-else class="muted">No submissions yet.</p>
  </ProfilePart>
</template>
