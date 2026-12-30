<script setup lang="ts">
import type { Entry } from '../../api/entries';
import { sectionOf } from '../../nav/sections';
import Icon from '../Icon.vue';

defineProps<{ entry: Entry; note?: string }>();
</script>

<template>
  <li>
    <a class="banner-link" :href="entry.url">
      <span class="wide"><img v-if="entry.banner" :src="entry.banner" alt="" loading="lazy" /><Icon v-else :name="sectionOf(entry.model).icon" /></span>
      <span>
        <b>{{ entry.name }}</b>
        <small>{{ note ?? (entry.by ? `by ${entry.by}` : entry.kind) }}</small>
      </span>
    </a>
  </li>
</template>
