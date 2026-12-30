<script setup lang="ts">
import { computed } from 'vue';
import { type SectionKey, viewHref, type PlaceName } from '../mode';
import { type KnownItem, PLACES, SECTIONS } from '../nav/places';
import SectionList from './views/SectionList.vue';

const props = defineProps<{ item: KnownItem }>();

const section = computed(() => SECTIONS.find((key) => key === props.item.place) ?? null);
const backHref = computed(() =>
  viewHref(section.value ? { name: 'settings', section: section.value } : { name: props.item.place as PlaceName }),
);
const listed: SectionKey[] = SECTIONS.filter((key) => key !== 'other');
</script>

<template>
  <div class="around">
    <div :class="section ? 'column' : 'row'">
      <a class="back" :href="backHref">Back to {{ PLACES[item.place].title }}</a>
      <SectionList v-if="section" :sections="listed" :current="section" />
    </div>
    <p v-if="item.key === 'settings/navoptions'" class="note-line">
      Options for the top bar and account icons only affect GameBanana's original pages. Page width and lists work everywhere.
    </p>
  </div>
</template>

<style>
.around {
  background: var(--bg);
}

.around .back {
  display: inline-block;
  padding: 10px 12px;
  color: var(--accent);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.row,
.column,
.note-line {
  padding: 4px 12px;
  border-bottom: 1px solid var(--line);
}

.note-line {
  padding: 12px 24px;
}

@media (min-width: 1100px) {
  .column {
    position: fixed;
    top: 56px;
    bottom: 0;
    left: 0;
    display: grid;
    align-content: start;
    gap: 6px;
    width: 264px;
    padding: 16px 12px;
    overflow-y: auto;
    border-right: 1px solid var(--line);
    border-bottom: 0;
    background: var(--bg);
  }
}

@media (max-width: 1099px) {
  .column .section-list {
    display: flex;
    flex-wrap: wrap;
  }
}
</style>
