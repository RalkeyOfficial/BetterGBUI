<script setup lang="ts">
import { onMounted, useTemplateRef } from 'vue';
import Icon from '../Icon.vue';

defineProps<{ title: string }>();
defineEmits<{ close: [] }>();
const dialog = useTemplateRef('dialog');
onMounted(() => dialog.value!.showModal());
</script>

<template>
  <dialog ref="dialog" class="modal" :aria-label="title" @close="$emit('close')">
    <div class="modal-head"><h2>{{ title }}</h2><button type="button" class="file-info" aria-label="Close" @click="dialog!.close()"><Icon name="x" /></button></div>
    <slot />
  </dialog>
</template>
