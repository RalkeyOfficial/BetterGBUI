<script setup lang="ts">
import { nextTick, shallowRef, watch } from 'vue';
import { apiGet } from '../../api/client';
import type { SettingsPortal } from '../../api/types';
import { openLogin } from '../../fallback';
import type { PlaceName, View } from '../../mode';
import { type Item, resolveItems } from '../../nav/places';
import { kept } from '../../queries/client';
import { keys } from '../../queries/keys';
import { refreshAccount } from '../account';
import AllPagesView from './AllPagesView.vue';
import PlaceView from './PlaceView.vue';
import SettingsView from './SettingsView.vue';
import UploadsView from './UploadsView.vue';

const props = defineProps<{ view: Extract<View, { name: PlaceName | 'settings' }> }>();
const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();

const items = shallowRef<Item[] | null>(null);
const memberId = shallowRef<number | null>(null);

async function loadItems() {
  const { id } = await refreshAccount();
  if (!id) return openLogin();
  memberId.value = id;
  items.value = resolveItems(await kept(keys.portal(id), (signal) => apiGet<SettingsPortal>(`Member/${id}/SettingsPortal`, { signal })));
}

/** All pages needs no data. Everything else shares one list. */
async function prepare() {
  const wanted = props.view;
  try {
    if (wanted.name !== 'all') await loadItems();
    await nextTick();
    emit('ready');
  } catch (error) {
    if (props.view === wanted) emit('failed', error);
  }
}

watch(() => props.view, prepare);
prepare();
</script>

<template>
  <AllPagesView v-if="view.name === 'all'" />
  <SettingsView v-else-if="view.name === 'settings'" :section="view.section" :items="items" />
  <UploadsView v-else-if="view.name === 'uploads' && memberId" :items="items" :member-id="memberId" />
  <PlaceView v-else-if="view.name !== 'uploads'" :key="view.name" :place="view.name" :items="items" />
</template>

<style>
.view {
  max-width: 1480px;
  margin: 0 auto;
  padding: 28px 24px 48px;
}

.view h1 {
  font-size: 23px;
  font-weight: 600;
  line-height: 1.2;
}

.view h2 {
  margin-bottom: 12px;
  font-size: 17px;
  font-weight: 600;
}

.view h3 {
  margin: 28px 0 8px;
  font-size: 15px;
  font-weight: 600;
}

/* Headings only take focus so screen readers continue from there. */
.view [data-focus]:focus {
  outline: none;
}

.view .muted {
  color: var(--muted);
}

.view .action {
  margin: 12px 20px 0 0;
  color: var(--accent);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.view .spaced {
  margin-top: 20px;
}

.narrow {
  max-width: 820px;
  margin: 0 auto;
}

.narrow h1 {
  margin-bottom: 16px;
}

.narrow h2 {
  margin: 28px 0 8px;
  font-size: 15px;
}

@media (max-width: 759px) {
  .view {
    padding: 20px 16px 40px;
  }
}
</style>
