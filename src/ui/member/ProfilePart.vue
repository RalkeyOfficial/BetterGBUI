<script setup lang="ts">
import { full } from '../format';
import Icon from '../Icon.vue';
import { useMember } from './context';
import { formHref } from './forms';

/** One box of a profile. */
defineProps<{
  title: string;
  count?: number;
  /** The tab with all of it. */
  href?: string;
  /** Where the owner changes it. */
  form?: string;
}>();
const { profile } = useMember();
</script>

<template>
  <section class="part">
    <div v-if="title" class="part-head">
      <h2>{{ title }}<template v-if="count">{{ ' ' }}<span class="how-many">{{ full(count) }}</span></template></h2>
      <a v-if="href" class="link" :href="href">Show all</a>
      <a v-if="form && profile.own" class="edit" :href="formHref(form, profile.id)" :aria-label="`Edit ${title}`" title="Edit"><Icon name="pencil" /></a>
      <slot name="head" />
    </div>
    <slot />
  </section>
</template>
