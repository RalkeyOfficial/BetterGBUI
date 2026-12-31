<script setup lang="ts">
import type { Guild } from '../../api/profile';
import { amount } from '../format';

defineProps<{ rows: Guild[] }>();
const about = ({ role, members }: Guild) => [role, members && amount(members, 'member')].filter(Boolean).join(', ');
</script>

<template>
  <ul class="guild-rows">
    <li v-for="row in rows" :key="row.key">
      <a :href="row.url"><img v-if="row.banner" :src="row.banner" alt="" loading="lazy" /><b>{{ row.name }}</b><small>{{ about(row) }}</small></a>
      <slot :row="row" />
    </li>
  </ul>
</template>
