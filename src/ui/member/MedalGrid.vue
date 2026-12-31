<script setup lang="ts">
import type { Medal } from '../../api/profile';
import { longAgo } from '../format';

defineProps<{ medals: Medal[] }>();
const about = ({ name, grade, at }: Medal) => [name, [grade && grade.charAt(0).toUpperCase() + grade.slice(1), at && longAgo(at)].filter(Boolean).join(', ')].filter(Boolean).join('\n');
</script>

<template>
  <ul class="medals">
    <li v-for="medal in medals" :key="medal.key"><img :src="medal.picture" :alt="medal.name" :title="about(medal)" loading="lazy" /></li>
  </ul>
</template>
