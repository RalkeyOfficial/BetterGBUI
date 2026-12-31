<script setup lang="ts">
import { computed } from 'vue';
import { loadPicks } from '../../api/games';
import { type View, viewHref } from '../../mode';
import { sectionOf } from '../../nav/sections';
import { keys } from '../../queries/keys';
import Listing from '../browse/Listing.vue';
import Picks from '../browse/Picks.vue';
import { useLoad } from '../browse/useLoad';

const props = defineProps<{ view: View }>();
const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();

const SECTIONS = ['Mod', 'Wip', 'Tutorial', 'Sound', 'Tool', 'Thread', 'Blog'];

const model = computed(() => (props.view.name === 'featured' ? props.view.model : 'Mod'));
const sections = computed(() => (SECTIONS.includes(model.value) ? SECTIONS : [...SECTIONS, model.value]));
const picks = useLoad((signal) => loadPicks(signal), () => keys.feed('picks'));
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
      <Listing :key="model" :model="model" :what="`featured ${sectionOf(model).name.toLowerCase()}`" featured with-game @ready="emit('ready')" @failed="emit('failed', $event)" />
    </section>
  </div>
</template>
