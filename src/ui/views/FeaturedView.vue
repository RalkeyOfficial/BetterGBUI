<script setup lang="ts">
import { computed, watch } from 'vue';
import { loadPicks } from '../../api/games';
import { featuredList } from '../../api/lists';
import { type View, viewHref } from '../../mode';
import { sectionOf } from '../../nav/sections';
import Choices from '../browse/Choices.vue';
import EntryList from '../browse/EntryList.vue';
import Picks from '../browse/Picks.vue';
import { useList } from '../browse/useList';
import { useLoad } from '../browse/useLoad';
import { setQuery, useAddress } from './router';

const props = defineProps<{ view: View }>();
const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();

const SECTIONS = ['Mod', 'Wip', 'Tutorial', 'Sound', 'Tool', 'Thread', 'Blog'];
const LIKED = 'Generic_MostLiked';
const ORDERS = [
  { value: '', name: 'Latest featured' },
  { value: LIKED, name: 'Most liked' },
];

const model = computed(() => (props.view.name === 'featured' ? props.view.model : 'Mod'));
const sections = computed(() => (SECTIONS.includes(model.value) ? SECTIONS : [...SECTIONS, model.value]));
const address = useAddress();
const order = computed({
  get: () => (address.value.searchParams.get('_sSort') === LIKED ? LIKED : ''),
  set: (value) => setQuery({ _sSort: value }),
});

const picks = useLoad(loadPicks);
const list = useList(
  () => `${model.value} ${order.value}`,
  () => featuredList({ model: model.value, liked: order.value === LIKED }),
);

let settled = false;
watch(list.state, (state) => {
  if (state === 'loading' || settled) return;
  settled = true;
  if (state === 'failed') emit('failed', list.error.value);
  else emit('ready');
});
</script>

<template>
  <div>
    <section class="block">
      <div class="head"><h1 data-focus tabindex="-1">Best of GameBanana</h1></div>
      <Picks :picks="picks" />
    </section>
    <section class="block">
      <div class="head"><h2>All featured</h2></div>
      <nav class="tabs" aria-label="Featured">
        <a v-for="one in sections" :key="one" :href="viewHref({ name: 'featured', model: one })" :aria-current="one === model ? 'page' : undefined">{{ sectionOf(one).name }}</a>
      </nav>
      <div class="toolbar"><Choices v-model="order" label="Order" :options="ORDERS" /></div>
      <EntryList :list="list" :model="model" with-game added />
    </section>
  </div>
</template>
