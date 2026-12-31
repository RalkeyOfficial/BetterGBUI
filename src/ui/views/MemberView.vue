<script setup lang="ts">
import { onBeforeUnmount, shallowRef, watch } from 'vue';
import { loadProfile, type Profile } from '../../api/profile';
import type { View } from '../../mode';

type MemberPage = Extract<View, { name: 'member' }>;
const props = defineProps<{ view: View }>();
const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();

const shown = shallowRef<Profile | null>(null);
let turn = 0;
onBeforeUnmount(() => turn++);

async function open(id: number): Promise<void> {
  const mine = ++turn;
  shown.value = null;
  try {
    const profile = await loadProfile(id);
    if (mine !== turn) return;
    shown.value = profile;
    document.title = `${profile.name} - GameBanana`;
    emit('ready');
  } catch (error) {
    if (mine === turn) emit('failed', error);
  }
}

watch(
  () => props.view as MemberPage,
  (view, before) => {
    if (view.name === 'member' && (before?.name !== 'member' || before.id !== view.id)) open(view.id);
  },
  { immediate: true },
);
</script>

<template>
  <p v-if="!shown" class="nothing" role="status" data-focus tabindex="-1">Loading…</p>
  <h1 v-else data-focus tabindex="-1">{{ shown.name }}</h1>
</template>
