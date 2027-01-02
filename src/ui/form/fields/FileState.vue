<script setup lang="ts">
import { computed } from 'vue';
import type { Kind } from '../useFiles';
import { useForm } from '../useForm';

/** Why one picture or file is not uploaded, with what someone can do about it. */
const props = defineProps<{ kind: Kind; id: string; name: string }>();
const { attached } = useForm();
const state = computed(() => attached.stateOf(props.id));
const why = computed(() => {
  const now = state.value;
  if (now.at === 'missing') return 'Your browser did not keep this one.';
  return now.at === 'refused' || now.at === 'failed' ? now.why : '';
});

function replace(event: Event): void {
  const file = (event.target as HTMLInputElement).files?.[0];
  (event.target as HTMLInputElement).value = '';
  if (file) attached.replace(props.id, file);
}
</script>

<template>
  <div v-if="why" class="add-wrong">
    <p role="alert" class="bad">{{ why }}</p>
    <button v-if="state.at === 'failed'" type="button" class="btn" @click="attached.again(id)">Try again<span class="sr"> with {{ name }}</span></button>
    <label class="btn"><input type="file" class="sr" :accept="kind === 'picture' ? 'image/*' : undefined" @change="replace" />{{ state.at === 'missing' ? 'Choose it again' : 'Choose another' }}<span class="sr">, for {{ name }}</span></label>
  </div>
</template>
