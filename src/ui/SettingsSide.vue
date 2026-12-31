<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue';
import { apiGet } from '../api/client';
import type { SettingsPortal } from '../api/types';
import { type PlaceName, type SectionKey, viewHref } from '../mode';
import { type Item, type KnownItem, PLACES, resolveItems, SECTIONS } from '../nav/places';
import { kept } from '../queries/client';
import { keys } from '../queries/keys';
import FindField from './views/FindField.vue';
import { findItems } from './views/itemGroups';
import SectionList from './views/SectionList.vue';

const props = defineProps<{ item: KnownItem; memberId: number }>();

const items = shallowRef<Item[] | 'loading' | 'failed'>('loading');
const known = computed(() => (Array.isArray(items.value) ? items.value : []));

// An extra. Without it, the form and our sections still work.
kept(keys.portal(props.memberId), (signal) => apiGet<SettingsPortal>(`Member/${props.memberId}/SettingsPortal`, { signal }))
  .then((portal) => (items.value = resolveItems(portal)))
  .catch(() => (items.value = 'failed'));

const section = computed(() => SECTIONS.find((key) => key === props.item.place) ?? null);
const backHref = computed(() =>
  viewHref(section.value ? { name: 'settings', section: section.value } : { name: props.item.place as PlaceName }),
);
const listed = computed<SectionKey[]>(() =>
  SECTIONS.filter((key) => key !== 'other' || section.value === 'other' || known.value.some((item) => item.place === 'other')),
);

const about = computed(() => {
  const full = known.value.find((item) => item.key === props.item.key);
  const { name, desc } = full ?? props.item;
  const renamed = full && full.original.toLowerCase() !== name.toLowerCase();
  return { name, text: [desc, renamed && `GameBanana calls this ${full.original}`].filter(Boolean).map((line) => `${line}.`).join(' ') };
});

const query = ref('');
const results = computed(() => (query.value.trim() ? findItems(known.value, query.value) : null));
</script>

<template>
  <div class="around">
    <div v-if="section" class="column">
      <h2>Settings</h2>
      <FindField v-model="query" label="Find a setting" />
      <SectionList v-if="!results" :sections="listed" :current="section" />
      <template v-else-if="Array.isArray(items)">
        <p role="status">{{ results.length === 1 ? '1 result' : `${results.length} results` }}</p>
        <ul v-if="results.length" class="found">
          <li v-for="row in results" :key="row.key">
            <a :href="row.href" :class="{ danger: row.danger }">{{ row.name }}<small>{{ row.note }}</small></a>
          </li>
        </ul>
        <p v-else>Try another word, or the name GameBanana uses for it.</p>
      </template>
      <p v-else role="status">{{ items === 'loading' ? 'Loading...' : 'The settings could not be loaded.' }}</p>
    </div>
    <div class="form-head">
      <a class="back" :href="backHref">Back to {{ PLACES[item.place].title }}</a>
      <template v-if="about.name">
        <h2>{{ about.name }}</h2>
        <p>{{ about.text }}</p>
      </template>
      <p v-if="item.key === 'settings/navoptions'">
        Options for the top bar and account icons only affect GameBanana's original pages. Page width and lists work everywhere.
      </p>
    </div>
  </div>
</template>

<style>
.around {
  background: var(--bg);
}

.around h2 {
  font-size: 17px;
  font-weight: 600;
}

.around p,
.around small {
  color: var(--muted);
}

.around .back {
  display: block;
  width: fit-content;
  padding: 6px 0;
  color: var(--accent);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.form-head {
  padding: 10px 24px 14px;
  border-bottom: 1px solid var(--line);
}

.column {
  display: grid;
  gap: 12px;
  padding: 14px 24px;
  border-bottom: 1px solid var(--line);
}

.column > p {
  padding: 0 12px;
}

.found a {
  display: block;
  padding: 8px 12px;
  border-radius: var(--radius);
}

.found a:hover {
  background: var(--raised);
}

.found .danger {
  color: var(--danger);
}

.found small {
  display: block;
  font-size: 13px;
}

@media (min-width: 1100px) {
  .column {
    position: fixed;
    top: 56px;
    bottom: 0;
    left: 0;
    align-content: start;
    width: 264px;
    padding: 20px 12px;
    overflow-y: auto;
    border-right: 1px solid var(--line);
    border-bottom: 0;
    background: var(--bg);
  }

  .column h2 {
    padding: 0 12px;
  }
}

@media (max-width: 1099px) {
  .column .find {
    max-width: 420px;
  }

  .column .section-list {
    display: flex;
    flex-wrap: wrap;
    margin-inline: -12px;
  }
}

@media (max-width: 759px) {
  .form-head,
  .column {
    padding-inline: 16px;
  }
}
</style>
