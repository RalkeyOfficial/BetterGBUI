<script setup lang="ts">
import type { Update } from '../../api/postLists';
import RichText from './RichText.vue';
import TimeAgo from './TimeAgo.vue';

defineProps<{ update: Update }>();
</script>

<template>
  <li>
    <p class="update-top">
      <b>{{ update.name || (update.version ? `Version ${update.version}` : 'Update') }}</b>
      <span v-if="update.name && update.version && !update.name.includes(update.version)" class="muted">{{ update.version }}</span>
      <span class="upd-when push"><TimeAgo class="muted" :at="update.at" /><slot /></span>
    </p>
    <ul v-if="update.changes.length" class="changes">
      <li v-for="(change, i) in update.changes" :key="i"><span :class="change.kind">{{ change.kind || 'Change' }}</span><span>{{ change.text }}</span></li>
    </ul>
    <RichText v-if="update.text" :html="update.text" />
    <p v-if="update.files.length" class="with">With {{ update.files.join(', ') }}</p>
  </li>
</template>
