<script setup lang="ts">
import { computed } from 'vue';
import type { Entry } from '../../api/entries';
import { ago, full, isRecent, short } from '../format';
import Icon from '../Icon.vue';

const props = defineProps<{ entry: Entry; added?: boolean }>();

const time = computed(() => (!props.added && props.entry.updated) || props.entry.added);
const dates = computed(() =>
  [props.entry.added && `Added ${ago(props.entry.added)} ago`, props.entry.updated && `updated ${ago(props.entry.updated)} ago`]
    .filter(Boolean)
    .join(', '),
);
</script>

<template>
  <span class="nums">
    <span :title="`${full(entry.likes)} likes`"><Icon name="thumbs-up" />{{ short(entry.likes) }}</span>
    <span v-if="entry.views" :title="`${full(entry.views)} views`"><Icon name="eye" />{{ short(entry.views) }}</span>
    <span class="posts" :title="`${full(entry.posts)} comments`"><Icon name="message-square" />{{ short(entry.posts) }}</span>
    <span v-if="entry.bounty" :title="`${full(entry.bounty)} points offered`"><Icon name="gift" />{{ short(entry.bounty) }}</span>
    <span v-if="entry.featured" class="star" title="Has been featured"><Icon name="star" /><span class="sr">Featured</span></span>
    <span v-if="time" class="when" :class="{ new: isRecent(time) }" :title="dates">{{ ago(time) }}</span>
  </span>
</template>
