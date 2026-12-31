<script setup lang="ts">
import type { LogLine } from '../../api/profile';
import { full } from '../format';
import TimeAgo from '../post/TimeAgo.vue';

defineProps<{ lines: LogLine[] }>();
</script>

<template>
  <ul class="log">
    <li v-for="line in lines" :key="line.key"><b v-if="line.amount">{{ line.amount > 0 ? '+' : '−' }}{{ full(Math.abs(line.amount)) }}</b><span>{{ line.text }}</span><TimeAgo v-if="line.at" class="muted" :at="line.at" /></li>
  </ul>
</template>
