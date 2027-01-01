<script setup lang="ts">
import { full } from '../format';
import Icon from '../Icon.vue';

/** One box of a page about a member, studio or club. */
defineProps<{
  title: string;
  count?: number;
  /** The tab with all of it. */
  href?: string;
  /** Where it can be changed, for who may do that. */
  edit?: string;
}>();
</script>

<template>
  <section class="part">
    <div v-if="title" class="part-head">
      <h2>{{ title }}<template v-if="count">{{ ' ' }}<span class="how-many">{{ full(count) }}</span></template></h2>
      <a v-if="href" class="link" :href="href">Show all</a>
      <a v-if="edit" class="edit" :href="edit" :aria-label="`Edit ${title}`" title="Edit"><Icon name="pencil" /></a>
      <slot name="head" />
    </div>
    <slot />
  </section>
</template>
