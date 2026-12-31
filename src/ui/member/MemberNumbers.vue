<script setup lang="ts">
import { computed } from 'vue';
import type { Numbers } from '../../api/profile';
import { type MemberTab, viewHref } from '../../mode';
import { gb } from '../../origin';
import { full } from '../format';
import { useMember } from './context';

const { profile, numbers } = useMember();
const { id } = profile;
const to = (tab: MemberTab, part = '') => viewHref({ name: 'member', id, tab, part });

const all: { key: keyof Numbers; name: string; href?: string }[] = [
  { key: 'submissions', name: 'Submissions', href: to('submissions') },
  { key: 'subscribers', name: 'Subscribers', href: to('network', 'subscribers') },
  { key: 'points', name: profile.rank ? `Points, ranked ${full(profile.rank)}` : 'Points', href: gb(`/members/logs/pointslog/${id}`) },
  { key: 'medals', name: 'Medals', href: to('medals', 'medals') },
  { key: 'featured', name: 'Featured', href: to('featured') },
  { key: 'thanked', name: 'Thanked' },
];
const known = computed(() => ({ ...numbers.value, ...profile.numbers }));
const shown = computed(() => all.filter(({ key }) => !numbers.value || known.value[key] !== undefined));
</script>

<template>
  <div class="figures" :aria-busy="!numbers">
    <component :is="one.href ? 'a' : 'div'" v-for="one in shown" :key="one.key" :href="one.href">
      <b>{{ known[one.key] === undefined ? '…' : full(known[one.key]!) }}</b>
      <span>{{ one.name }}</span>
    </component>
  </div>
</template>
