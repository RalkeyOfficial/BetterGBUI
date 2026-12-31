<script setup lang="ts">
import { computed } from 'vue';
import type { Entry } from '../../api/entries';
import { sectionOf } from '../../nav/sections';
import Icon from '../Icon.vue';
import { isShown, showAnyway } from './shown';

const props = defineProps<{ entry: Entry; note?: string }>();

const covered = computed(() => props.entry.covered && !isShown(props.entry.key));
</script>

<template>
  <li class="banner-link">
    <button v-if="covered" type="button" class="wide" :aria-label="`Sensitive content, show the picture of ${entry.name}`" @click="showAnyway(entry.key)">
      <Icon name="eye-off" />
    </button>
    <a v-else class="wide" :href="entry.url" tabindex="-1" aria-hidden="true">
      <img v-if="entry.banner" :src="entry.banner" alt="" loading="lazy" /><Icon v-else :name="sectionOf(entry.model).icon" />
    </a>
    <a :href="entry.url">
      <b>{{ entry.name }}</b>
      <small>{{ note ?? (entry.by ? `by ${entry.by}` : entry.kind) }}</small>
    </a>
    <slot />
  </li>
</template>
