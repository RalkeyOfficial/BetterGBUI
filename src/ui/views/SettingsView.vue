<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { SectionKey } from '../../mode';
import { type Item, PLACES, SECTIONS, whereText } from '../../nav/places';
import { matches } from '../../nav/search';
import ItemRows, { type Row } from '../ItemRows.vue';
import FindField from './FindField.vue';
import { itemGroups, toRow } from './itemGroups';
import SectionList from './SectionList.vue';

const props = defineProps<{ section: SectionKey; items: Item[] | null }>();

const query = ref('');
const searching = computed(() => query.value.trim() !== '');
const sections = computed(() => SECTIONS.filter((key) => key !== 'other' || props.items?.some((i) => i.place === 'other')));

const results = computed<Row[]>(() =>
  (props.items ?? [])
    .filter((item) => matches(query.value.trim(), item.name, item.original, item.desc, whereText(item)))
    .map((item) => {
      const known = item.original.toLowerCase() === item.name.toLowerCase();
      return { ...toRow(item), note: whereText(item) + (known ? '' : `. Called ${item.original} on GameBanana`) };
    }),
);

const endSearch = () => (query.value = '');
watch(() => props.section, endSearch);
</script>

<template>
  <div class="settings">
    <h1>Settings</h1>
    <div class="cols">
      <div class="side">
        <FindField v-model="query" label="Find a setting" />
        <SectionList :sections="sections" :current="searching ? null : section" @click="endSearch" />
      </div>
      <section v-if="searching">
        <div role="status">
          <h2>{{ !items ? 'Loading...' : results.length === 1 ? '1 result' : `${results.length} results` }}</h2>
        </div>
        <ItemRows v-if="results.length" :rows="results" />
        <p v-else-if="items" class="muted">Try another word, or the name GameBanana uses for it.</p>
      </section>
      <section v-else>
        <h2 data-focus tabindex="-1">{{ PLACES[section].title }}</h2>
        <p v-if="!items" class="muted">Loading...</p>
        <template v-for="group in itemGroups(items ?? [], section)" :key="group.title">
          <h3 v-if="group.title">{{ group.title }}</h3>
          <ItemRows :rows="group.rows" />
        </template>
      </section>
    </div>
  </div>
</template>

<style>
.settings > h1 {
  margin-bottom: 20px;
}

.cols {
  display: grid;
  grid-template-columns: 264px minmax(0, 760px);
  gap: 48px;
  align-items: start;
}

.side {
  position: sticky;
  top: 80px;
  display: grid;
  gap: 14px;
}

@media (max-width: 1099px) {
  .cols {
    grid-template-columns: 220px minmax(0, 1fr);
    gap: 28px;
  }
}

@media (max-width: 759px) {
  .cols {
    grid-template-columns: minmax(0, 1fr);
  }

  .side {
    position: static;
  }
}
</style>
