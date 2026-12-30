<script setup lang="ts">
import type { Issue } from '../../api/postLists';
import RichText from './RichText.vue';
import TimeAgo from './TimeAgo.vue';

defineProps<{ issue: Issue }>();
</script>

<template>
  <li class="issue">
    <RichText :html="issue.text" />
    <span class="state" :class="{ done: !issue.open }">{{ issue.open ? 'Open' : 'Closed' }}</span>
    <small><template v-if="issue.sticky">Pinned, </template><template v-if="issue.by"><a v-if="issue.byUrl" class="plain" :href="issue.byUrl">{{ issue.by }}</a><template v-else>{{ issue.by }}</template>, </template><TimeAgo :at="issue.at" /></small>
  </li>
</template>
