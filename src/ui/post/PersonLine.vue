<script setup lang="ts">
import type { Member } from '../../api/people';
import MemberName from './MemberName.vue';
import TimeAgo from './TimeAgo.vue';

defineProps<{ /** Nobody, when they chose to stay anonymous. */ who: Member | null; at?: number }>();
</script>

<template>
  <li>
    <a v-if="who" :href="who.url || undefined"><MemberName :who="who" /></a>
    <span v-else class="muted">Anonymous</span>
    <span class="said"><slot /></span>
    <TimeAgo v-if="at" class="muted" :at="at" />
  </li>
</template>
