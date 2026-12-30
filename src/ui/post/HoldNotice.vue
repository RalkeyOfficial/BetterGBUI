<script setup lang="ts">
import { computed } from 'vue';
import { usePost } from './context';
import RichText from './RichText.vue';
import TimeAgo from './TimeAgo.vue';

const { post } = usePost();
const hold = computed(() => post.withheld!);
</script>

<template>
  <div class="hold">
    <p><template v-if="hold.at">Withheld <TimeAgo :at="hold.at" />. </template>It stays restricted until the author has fixed what is wrong.</p>
    <div v-for="(rule, i) in hold.rules" :key="i">
      <p><b>{{ rule.name }}</b></p>
      <RichText v-if="rule.text" :html="rule.text" />
      <template v-if="rule.fix"><p class="muted">How to fix it</p><RichText :html="rule.fix" /></template>
    </div>
  </div>
</template>
