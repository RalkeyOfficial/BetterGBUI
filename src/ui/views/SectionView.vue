<script setup lang="ts">
import { computed } from 'vue';
import type { View } from '../../mode';
import { viewHref } from '../../mode';
import { sectionOf } from '../../nav/sections';
import { gb } from '../../origin';
import Icon from '../Icon.vue';
import Listing from '../browse/Listing.vue';

const props = defineProps<{ view: Extract<View, { model: string }> }>();
defineEmits<{ ready: []; failed: [error: unknown] }>();

const section = computed(() => sectionOf(props.view.model));
</script>

<template>
  <div>
    <div class="head">
      <h1 data-focus tabindex="-1">All {{ section.name.toLowerCase() }}</h1>
      <span class="push links">
        <a class="link" :href="viewHref({ name: 'featured', model: section.model })">Featured {{ section.name.toLowerCase() }}</a>
        <a class="btn" :href="gb(`/${section.slug}/add`)"><Icon name="plus" />Add {{ /^[aeiou]/i.test(section.one) ? 'an' : 'a' }} {{ section.one.toLowerCase() }}</a>
      </span>
    </div>
    <Listing :key="section.model" :model="section.model" with-game @ready="$emit('ready')" @failed="$emit('failed', $event)" />
  </div>
</template>
