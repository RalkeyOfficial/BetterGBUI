<script setup lang="ts">
import type { List } from '../browse/useList';
import Icon from '../Icon.vue';

/** The end of a list that is only a part of the page. It never grows by itself, or what comes after it could not be reached. */
defineProps<{ list: List<any>; what?: string }>();
</script>

<template>
  <p v-if="list.state.value === 'failed'" role="alert" class="muted">{{ list.items.value.length ? 'The rest' : 'This list' }} could not be loaded. <button type="button" class="link" @click="list.retry">Try again</button></p>
  <p v-else-if="list.state.value === 'loading'" class="muted">Loading…</p>
  <button v-else-if="list.state.value === 'ready'" type="button" class="more-btn" @click="list.more"><Icon name="chevron-down" />Show more{{ what ? ` ${what}` : '' }}</button>
</template>
