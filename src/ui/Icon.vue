<script setup lang="ts">
import { type IconName, icons } from './icons';

defineProps<{ name: IconName }>();
</script>

<template>
  <!-- The only markup set as HTML: our own icon files. -->
  <span class="icon" aria-hidden="true" v-html="icons[name]" />
</template>

<style>
.icon,
.icon svg {
  display: block;
  flex: none;
  width: 20px;
  height: 20px;
}
</style>
