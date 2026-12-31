<script setup lang="ts">
import { computed, onBeforeUnmount, provide, shallowRef, watch } from 'vue';
import { loadMemberPage, loadProfile, loadStyleAddress, type Profile } from '../../api/profile';
import type { View } from '../../mode';
import { cssOf } from '../../style/paint';
import { GROUND, type Styled, useStyle } from '../../style/worn';
import '../member/member.css';
import StyleSwitch from '../member/StyleSwitch.vue';

type MemberPage = Extract<View, { name: 'member' }>;
const props = defineProps<{ view: View }>();
const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();

const shown = shallowRef<Profile | null>(null);
const styled = shallowRef<Styled | null>(null);
const { state, dress, setOn } = useStyle(styled);
provide(GROUND, computed(() => dress.value?.ground));
let turn = 0;
onBeforeUnmount(() => turn++);

async function open(id: number): Promise<void> {
  const mine = ++turn;
  shown.value = null;
  styled.value = null;
  const address = loadStyleAddress(id).catch(() => '');
  try {
    const profile = await loadProfile(id);
    if (mine !== turn) return;
    shown.value = profile;
    document.title = `${profile.name} - GameBanana`;
    emit('ready');
  } catch (error) {
    if (mine === turn) emit('failed', error);
    return;
  }
  const page = loadMemberPage(id);
  page.catch(() => {});
  const style = await address;
  if (mine === turn) styled.value = { id, style, css: async () => (await page).css };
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
  <div v-else class="member">
    <div v-if="dress?.banner" class="headline" :style="cssOf(dress.banner)" />
    <h1 data-focus tabindex="-1">{{ shown.name }}</h1>
    <StyleSwitch :id="shown.id" :name="shown.name" :state="state" @choose="setOn" />
  </div>
</template>
