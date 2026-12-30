<script setup lang="ts">
import { apiGet } from '../../api/client';
import type { View } from '../../mode';
import { useLoad } from '../browse/useLoad';

const props = defineProps<{ view: View }>();
const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();
const { data } = useLoad(async () => {
  const { model, id } = props.view as Extract<View, { name: 'post' }>;
  const post = await apiGet<any>(`${model}/${id}/ProfilePage`).catch((error) => (emit('failed', error), null));
  if (post) emit('ready');
  return post;
});
</script>

<template>
  <h1 data-focus tabindex="-1">{{ data?._sName ?? 'Loading…' }}</h1>
</template>
