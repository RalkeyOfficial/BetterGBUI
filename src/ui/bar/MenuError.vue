<script setup lang="ts">
import { openOriginal } from '../account';

defineProps<{ what: string }>();
</script>

<template>
  <p class="panel-text">{{ what }} could not be loaded.</p>
  <button type="button" @click="openOriginal">Open GameBanana's own page</button>
</template>
