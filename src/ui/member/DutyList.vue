<script setup lang="ts">
import type { Duty } from '../../api/profile';

defineProps<{ duties: Duty[] }>();
</script>

<template>
  <template v-for="duty in duties" :key="duty.title">
    <h3 class="duty-name">{{ duty.title }}</h3>
    <ul class="labels">
      <li v-for="(item, i) in duty.items" :key="i"><component :is="item.url ? 'a' : 'span'" :href="item.url || undefined" class="little"><img v-if="item.picture" :src="item.picture" alt="" loading="lazy" />{{ item.name }}</component></li>
    </ul>
  </template>
</template>
