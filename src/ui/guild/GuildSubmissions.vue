<script setup lang="ts">
import { computed } from 'vue';
import { viewHref } from '../../mode';
import { sectionOf } from '../../nav/sections';
import Listing from '../browse/Listing.vue';
import SectionChips from '../browse/SectionChips.vue';
import { sectionChips } from '../member/sectionChips';
import { useGuild } from './context';
import GuildFeed from './GuildFeed.vue';

/** Everything of a studio, or only what is in the section of this model. */
const props = defineProps<{ part: string }>();
const { guild, counts } = useGuild();
const { id } = guild;

const hrefOf = (part: string) => viewHref({ name: 'guild', model: 'Studio', id, tab: 'submissions', part });
const chips = computed(() => {
  const known = sectionChips(counts.value, hrefOf);
  // The address can ask for any section.
  const extra = props.part && !known.some((chip) => chip.model === props.part) ? [{ model: props.part, name: sectionOf(props.part).name, href: hrefOf(props.part) }] : [];
  return [{ model: '', name: 'All', href: hrefOf('') }, ...known, ...extra];
});
</script>

<template>
  <section class="part">
    <h2 class="sr">Submissions</h2>
    <SectionChips v-if="chips.length > 1" :chips="chips" :current="part" />
    <Listing v-if="part" :key="part" :model="part" :studio="id" with-game />
    <GuildFeed v-else />
  </section>
</template>
