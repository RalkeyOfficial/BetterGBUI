<script setup lang="ts">
import type { Friend } from '../../api/profile';
import MemberFace from '../post/MemberFace.vue';

defineProps<{ people: Friend[] }>();
const nameOf = (one: Friend) => (one.online ? `${one.name}, online` : one.name);
</script>

<template>
  <ul class="faces">
    <li v-for="one in people" :key="one.id"><a :href="one.url" :title="nameOf(one)" :aria-label="nameOf(one)"><MemberFace :who="one" /><span v-if="one.online" class="live small" /></a></li>
  </ul>
</template>
