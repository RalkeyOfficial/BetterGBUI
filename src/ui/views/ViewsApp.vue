<script setup lang="ts">
import { nextTick, shallowRef, useTemplateRef, watch } from 'vue';
import { apiGet } from '../../api/client';
import type { SettingsPortal } from '../../api/types';
import { type Item, resolveItems } from '../../nav/places';
import { refreshAccount } from '../account';
import AllPagesView from './AllPagesView.vue';
import PlaceView from './PlaceView.vue';
import { followViewLinks, titleOf, useView } from './router';
import SettingsView from './SettingsView.vue';
import UploadsView from './UploadsView.vue';

const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();

const view = useView();
const items = shallowRef<Item[] | null>(null);
const memberId = shallowRef<number | null>(null);
const root = useTemplateRef('root');

let loading: Promise<void> | undefined;

async function loadItems() {
  const { id } = await refreshAccount();
  memberId.value = id;
  items.value = resolveItems(await apiGet<SettingsPortal>(`Member/${id}/SettingsPortal`));
}

/** All pages needs no data. Everything else shares one list, fetched once. */
async function prepare() {
  try {
    if (view.value.name !== 'all') await (loading ??= loadItems());
    await nextTick();
    emit('ready');
  } catch (error) {
    emit('failed', error);
  }
}

watch(view, async (next) => {
  document.title = titleOf(next);
  prepare();
  await nextTick();
  root.value?.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true });
});
prepare();
</script>

<template>
  <div ref="root" class="view" @click="followViewLinks">
    <main>
      <AllPagesView v-if="view.name === 'all'" />
      <SettingsView v-else-if="view.name === 'settings'" :section="view.section ?? 'account'" :items="items" />
      <UploadsView v-else-if="view.name === 'uploads' && memberId" :items="items" :member-id="memberId" />
      <PlaceView v-else-if="view.name !== 'uploads'" :key="view.name" :place="view.name" :items="items" />
    </main>
  </div>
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

.view .spaced {
  margin-top: 20px;
}

.narrow {
  max-width: 820px;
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
