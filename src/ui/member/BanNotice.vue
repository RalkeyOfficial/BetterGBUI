<script setup lang="ts">
import type { Profile } from '../../api/profile';
import PostNotice from '../post/PostNotice.vue';
import RichText from '../post/RichText.vue';
import TimeAgo from '../post/TimeAgo.vue';

defineProps<{ ban: NonNullable<Profile['banned']> }>();
</script>

<template>
  <PostNotice class="ban" icon="ban" tone="bad" title="This member is banned for breaking GameBanana's rules">
    <dl v-if="ban.at || ban.length" class="fact-list">
      <template v-if="ban.at"><dt>Banned</dt><dd><TimeAgo :at="ban.at" /></dd></template>
      <template v-if="ban.length"><dt>For</dt><dd>{{ ban.length }}</dd></template>
    </dl>
    <RichText v-if="ban.notice" class="rich" :html="ban.notice" />
  </PostNotice>
</template>
