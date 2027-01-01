<script setup lang="ts">
import { computed } from 'vue';
import { type GuildTab, viewHref } from '../../mode';
import type { Loaded } from '../browse/useLoad';
import { full } from '../format';
import { useGuild } from './context';

const { guild, posted, featured, talked } = useGuild();
const { model, id } = guild;
const to = (tab: GuildTab) => viewHref({ name: 'guild', model, id, tab, part: '' });

/** What did not load is left out. */
const total = (of: Loaded<{ total: number }>) => (of.data.value ? full(of.data.value.total) : of.failed.value ? null : '…');
const shown = computed(() =>
  [
    { name: guild.members === 1 ? 'Member' : 'Members', value: full(guild.members), href: to('members') },
    ...(model === 'Club'
      ? [{ name: 'Comments', value: total(talked), href: undefined }]
      : [
          { name: 'Submissions', value: total(posted), href: to('submissions') },
          { name: 'Subscribers', value: full(guild.subscribers), href: undefined },
          { name: 'Rank of all studios', value: guild.rank ? `#${full(guild.rank)}` : 'Not yet', href: viewHref({ name: 'community', tab: 'Studio', list: 'ranks' }) },
          { name: 'Featured', value: total(featured), href: to('featured') },
        ]),
  ].filter(({ value }) => value !== null),
);
</script>

<template>
  <div class="figures" :aria-busy="shown.some(({ value }) => value === '…')">
    <component :is="one.href ? 'a' : 'div'" v-for="one in shown" :key="one.name" :href="one.href">
      <b>{{ one.value }}</b>
      <span>{{ one.name }}</span>
    </component>
  </div>
</template>
