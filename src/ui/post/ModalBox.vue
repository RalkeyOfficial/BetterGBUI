<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue';
import Icon from '../Icon.vue';

const props = defineProps<{ title: string; /** Cannot be closed for a moment. */ locked?: boolean; /** For a form that fills the window. Its `foot` stays in view. */ wide?: boolean }>();
const emit = defineEmits<{ close: [] }>();
const dialog = useTemplateRef('dialog');
onMounted(() => dialog.value!.showModal());
// Closing it gives the focus back to what opened it.
onBeforeUnmount(() => dialog.value!.close());

/** A second Escape closes a dialog whatever `cancel` says. */
function onClose(): void {
  if (!dialog.value) return;
  if (props.locked) dialog.value!.showModal();
  else emit('close');
}
</script>

<template>
  <dialog ref="dialog" class="modal" :class="{ 'modal-wide': wide }" :aria-label="title" @cancel="locked && $event.preventDefault()" @close="onClose">
    <div class="modal-head"><h2>{{ title }}</h2><button type="button" class="file-info" aria-label="Close" :disabled="locked" @click="dialog!.close()"><Icon name="x" /></button></div>
    <div class="modal-body"><slot /></div>
    <div v-if="$slots.foot" class="modal-foot"><slot name="foot" /></div>
  </dialog>
</template>
