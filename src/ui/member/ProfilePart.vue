<script setup lang="ts">
import { full } from '../format';

/** One box of a profile. */
defineProps<{ title: string; count?: number; /** The tab with all of it. */ href?: string }>();
</script>

<template>
  <section class="part">
    <div v-if="title" class="part-head">
      <h2>{{ title }}<template v-if="count">{{ ' ' }}<span class="how-many">{{ full(count) }}</span></template></h2>
      <a v-if="href" class="link" :href="href">Show all</a>
      <slot name="head" />
    </div>
    <slot />
  </section>
</template>
