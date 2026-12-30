<script setup lang="ts">
import { computed, nextTick, onMounted, useTemplateRef, watch } from 'vue';
import type { GamePage } from '../../api/games';
import { viewHref } from '../../mode';
import { sectionOf } from '../../nav/sections';
import { gb } from '../../origin';
import { short } from '../format';
import Icon from '../Icon.vue';
import MenuButton from '../MenuButton.vue';
import { centerCurrent } from './centerCurrent';
import { gameTabName } from './gameTabs';

const props = defineProps<{ game: GamePage; tab: string }>();

const FIRST = ['Question', 'Request', 'Sound', 'Tool', 'Tutorial', 'Wip'];
const EXTRA = ['replies', 'Collection', 'featured'];

const href = (tab: string) => viewHref({ name: 'game', id: props.game.id, tab });
const count = (model: string) =>
  model === 'Mod' ? props.game.categories.reduce((sum, c) => sum + c.count, 0) : (props.game.sections.find((s) => s.model === model)?.count ?? 0);
const first = computed(() => FIRST.filter((model) => count(model) || model === props.tab));
const rest = computed(() =>
  props.game.sections
    .filter((s) => ![...FIRST, ...EXTRA, 'Mod'].includes(s.model) && (s.count || s.model === props.tab))
    .sort((a, b) => b.count - a.count),
);
const inMenu = computed(() => EXTRA.includes(props.tab) || rest.value.some((s) => s.model === props.tab));
const current = (tab: string) => (tab === props.tab ? 'page' : undefined);

const row = useTemplateRef('row');
const center = () => row.value && centerCurrent(row.value);
onMounted(center);
watch(
  () => props.tab,
  () => nextTick(center),
);
</script>

<template>
  <nav ref="row" class="tabs" :aria-label="game.name">
    <a :href="href('Mod')" :aria-current="current('Mod')">Mods<small v-if="count('Mod')">{{ short(count('Mod')) }}</small></a>
    <a v-for="model in first" :key="model" :href="href(model)" :aria-current="current(model)">{{ sectionOf(model).name }}<small>{{ short(count(model)) }}</small></a>
    <MenuButton :label="inMenu ? `${gameTabName(tab)}, more sections` : 'More'" align="left" fixed :class="{ here: inMenu }">
      <template #button><span>{{ inMenu ? gameTabName(tab) : 'More' }}</span><Icon name="chevron-down" /></template>
      <a v-for="key in EXTRA" :key="key" :href="href(key)" :aria-current="current(key)">{{ gameTabName(key) }}</a>
      <hr />
      <a v-for="s in rest" :key="s.model" :href="href(s.model)" :aria-current="current(s.model)">{{ sectionOf(s.model).name }}<span class="amount">{{ short(s.count) }}</span></a>
      <hr v-if="rest.length" />
      <a :href="gb(`/games/exchange/${game.id}`)">Exchange points for games</a>
    </MenuButton>
    <a :href="href('start')" :aria-current="current('start')">Get started</a>
    <a :href="href('about')" :aria-current="current('about')">About</a>
  </nav>
</template>
