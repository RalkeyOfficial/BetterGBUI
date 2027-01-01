<script setup lang="ts">
import { computed, onMounted, useTemplateRef, watch } from 'vue';
import { type GuildTab, viewHref } from '../../mode';
import { centerCurrent } from '../browse/centerCurrent';
import { short } from '../format';
import { kindOf } from '../post/context';
import { useGuild } from './context';
import { TAB_NAMES, tabsOf } from './tabNames';

const props = defineProps<{ tab: GuildTab }>();
const { guild, standing, posted, featured, rules } = useGuild();
const { model, id } = guild;

const counts = computed<Partial<Record<GuildTab, number>>>(() => ({
  submissions: posted.data.value?.total,
  featured: featured.data.value?.total,
  members: guild.members,
  open: guild.positions.length,
  rules: rules.data.value?.length,
}));
const tabs = computed(() =>
  [...tabsOf(model), ...(standing.value === 'leader' ? ['manage' as const] : [])].map((tab) => ({ tab, name: TAB_NAMES[tab], count: counts.value[tab], href: viewHref({ name: 'guild', model, id, tab, part: '' }) })),
);

const row = useTemplateRef('row');
const center = () => row.value && centerCurrent(row.value);
onMounted(center);
// The numbers make the tabs wider.
watch([() => props.tab, tabs], center, { flush: 'post' });
</script>

<template>
  <nav ref="row" class="tabs" :aria-label="`This ${kindOf(model)}`">
    <a v-for="t in tabs" :key="t.tab" :href="t.href" :aria-current="t.tab === tab ? 'page' : undefined">{{ t.name }}<small v-if="t.count">{{ short(t.count) }}</small></a>
  </nav>
</template>
