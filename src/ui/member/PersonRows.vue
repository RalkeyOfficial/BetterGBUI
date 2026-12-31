<script setup lang="ts">
import type { PersonRow } from '../../api/profileLists';
import MemberFace from '../post/MemberFace.vue';
import MemberName from '../post/MemberName.vue';

defineProps<{ rows: PersonRow[]; /** What to say about someone. */ note: (row: PersonRow) => string }>();
</script>

<template>
  <ul class="crowd">
    <li v-for="row in rows" :key="row.key">
      <a :href="row.who.url">
        <span class="face-box"><MemberFace :who="row.who" /><span v-if="row.online" class="live small" /></span>
        <span><MemberName :who="row.who" /><small>{{ note(row) }}</small></span>
      </a>
      <slot :row="row" />
    </li>
  </ul>
</template>
