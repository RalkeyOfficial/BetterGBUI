<script setup lang="ts">
import { ref } from 'vue';
import Icon from '../Icon.vue';

/** An optional part of a form, as one line with what it is set to now. */
defineProps<{ title: string; about: string; /** As plain text. */ value: string }>();
const open = ref(false);
</script>

<template>
  <div class="upd-fold">
    <button type="button" :aria-expanded="open" @click="open = !open"><b>{{ title }}</b><span :class="{ muted: !value }">{{ value || 'Empty' }}</span><Icon name="chevron-down" /></button>
    <div v-if="open" class="upd-fold-body"><p class="upd-about">{{ about }}</p><slot /></div>
  </div>
</template>
