<script setup lang="ts">
import { ref } from 'vue';
import { isFirst } from '../firstClick';

/** Asks once more before it does something that cannot be undone. */
defineProps<{ sure: string; disabled?: boolean }>();
const emit = defineEmits<{ yes: [] }>();
const asking = ref(false);

function click(event: MouseEvent): void {
  if (!isFirst(event)) return;
  if (asking.value) emit('yes');
  asking.value = !asking.value;
}
</script>

<template>
  <button type="button" :disabled="disabled" @click="click" @blur="asking = false"><template v-if="asking">{{ sure }}</template><slot v-else /></button>
</template>
