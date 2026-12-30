<script setup lang="ts">
import { watch } from 'vue';
import { featuredList } from '../../api/lists';
import EntryList from './EntryList.vue';
import { useList } from './useList';

const props = defineProps<{ game: number }>();
const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();

const list = useList(
  () => String(props.game),
  () => featuredList({ game: props.game }),
);
watch(list.state, (state) => {
  if (state === 'loading') return;
  if (state === 'failed' && !list.items.value.length) emit('failed', list.error.value);
  else emit('ready');
});
</script>

<template>
  <EntryList :list="list"><p class="nothing">Nothing of this game has been featured yet.</p></EntryList>
</template>
