<script setup lang="ts">
import Icon from '../Icon.vue';

defineProps<{ steps: { name: string; href: string }[] }>();
</script>

<template>
  <nav class="crumbs" aria-label="Breadcrumbs">
    <template v-for="(step, i) in steps" :key="i">
      <Icon v-if="i" name="chevron-right" />
      <a :href="step.href" :aria-current="i === steps.length - 1 ? 'page' : undefined">{{ step.name }}</a>
    </template>
  </nav>
</template>
