<script setup lang="ts">
import { onBeforeUnmount, shallowRef, watch } from 'vue';
import { loadMemberPage, loadProfile, loadStyleAddress, type Profile } from '../../api/profile';
import type { View } from '../../mode';
import { bare, fontSources, loadFonts, theirs } from '../../style/fonts';
import { measureStyle } from '../../style/measure';

type MemberPage = Extract<View, { name: 'member' }>;
const props = defineProps<{ view: View }>();
const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();

const shown = shallowRef<Profile | null>(null);
const nameStyle = shallowRef<Record<string, string>>({});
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
    wear(id, mine);
  } catch (error) {
    if (mine === turn) emit('failed', error);
  }
}

async function wear(id: number, mine: number): Promise<void> {
  const style = await loadStyleAddress(id);
  if (!style) return;
  const { css } = await loadMemberPage(id);
  const found = await measureStyle(css, style);
  if (!found || mine !== turn) return;
  const family = bare(found.h1!.fontFamily!.split(',')[0]!);
  nameStyle.value = { color: found.h1!.color!, fontFamily: `"${theirs(family)}", ${family}, Geist` };
  loadFonts(await fontSources(style, [family]));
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
  <h1 v-else :style="nameStyle" data-focus tabindex="-1">{{ shown.name }}</h1>
</template>
