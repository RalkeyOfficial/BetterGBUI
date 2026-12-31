<script setup lang="ts">
import { computed } from 'vue';
import { viewHref } from '../../mode';
import { sectionOf } from '../../nav/sections';
import Listing from '../browse/Listing.vue';
import SectionChips from '../browse/SectionChips.vue';
import AllSubmissions from './AllSubmissions.vue';
import { useMember } from './context';
import { sectionChips } from './sectionChips';

/** Everything a member posted, or only what is in the section of this model. */
const props = defineProps<{ part: string }>();
const { profile, counts } = useMember();

const hrefOf = (part: string) => viewHref({ name: 'member', id: profile.id, tab: 'submissions', part });
const chips = computed(() => {
  const known = sectionChips(profile.id, counts.value);
  // The address can ask for any section.
  const extra = props.part && !known.some((chip) => chip.model === props.part) ? [{ model: props.part, name: sectionOf(props.part).name, href: hrefOf(props.part) }] : [];
  return [{ model: '', name: 'All', href: hrefOf('') }, ...known, ...extra];
});
</script>

<template>
  <section class="part">
    <h2 class="sr">Submissions</h2>
    <SectionChips v-if="chips.length > 1" :chips="chips" :current="part" />
    <Listing v-if="part" :key="part" :model="part" :submitter="profile.id" with-game />
    <AllSubmissions v-else />
  </section>
</template>
