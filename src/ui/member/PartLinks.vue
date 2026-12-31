<script setup lang="ts">
import { onMounted, useTemplateRef, watch } from 'vue';
import { type MemberTab, viewHref } from '../../mode';
import { centerCurrent } from '../browse/centerCurrent';
import { useMember } from './context';

/** The lists of one tab, each with an address of its own. */
const props = defineProps<{ tab: MemberTab; parts: Record<string, string>; current: string }>();
const { profile } = useMember();
const row = useTemplateRef('row');
const center = () => row.value && centerCurrent(row.value);
onMounted(center);
watch(() => props.current, center, { flush: 'post' });
</script>

<template>
  <nav ref="row" class="choices part-links" aria-label="Lists">
    <a v-for="(name, part) in parts" :key="part" :href="viewHref({ name: 'member', id: profile.id, tab, part })" :aria-current="part === current ? 'page' : undefined">{{ name }}</a>
  </nav>
</template>
