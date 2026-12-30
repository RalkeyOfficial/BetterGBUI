<script setup lang="ts">
import Icon from '../Icon.vue';
import type { IconName } from '../icons';

defineProps<{ icon: IconName; title: string; /** Red for what is wrong, grey for what is only good to know. */ tone?: 'bad' | 'calm' }>();
</script>

<template>
  <section class="notice" :class="tone">
    <Icon :name="icon" />
    <div><h2>{{ title }}</h2><slot /></div>
  </section>
</template>
