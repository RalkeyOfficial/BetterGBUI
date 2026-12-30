<script setup lang="ts">
import { computed } from 'vue';
import { sectionOf } from '../../nav/sections';
import { gb } from '../../origin';
import Icon from '../Icon.vue';
import { has, usePost } from './context';
import RichText from './RichText.vue';
import TimeAgo from './TimeAgo.vue';

const { post, rights } = usePost();
const hold = computed(() => post.withheld!);
const page = computed(() => (post.own || has(rights.value, 'WithholdPost_ListRecords') ? gb(`/${sectionOf(post.model).slug}/admin/withhold/${post.id}`) : ''));
</script>

<template>
  <div class="hold">
    <p>
      <template v-if="hold.at">Withheld <TimeAgo :at="hold.at" /><template v-if="page && hold.by"> by <a class="link" :href="hold.by.url || undefined">{{ hold.by.name }}</a></template>{{ page ? ` (${hold.hard ? 'hardhold' : 'softhold'})` : '' }}. </template>
      {{ hold.hard ? 'Others cannot see it until' : 'It is restricted until' }} {{ post.own ? 'what is wrong has been fixed' : 'the author has fixed what is wrong' }}.
    </p>
    <div v-for="(rule, i) in hold.rules" :key="i" :class="{ fixed: rule.fixed }">
      <p><b>{{ rule.name }}</b> <span v-if="rule.fixed" class="label-chip">Fixed</span></p>
      <RichText v-if="rule.text" :html="rule.text" />
      <template v-if="rule.fix"><p class="muted">How to fix it</p><RichText :html="rule.fix" /></template>
    </div>
    <div v-if="hold.notes"><p class="muted">Notes</p><RichText :html="hold.notes" /></div>
    <template v-if="page">
      <p>
        <template v-if="hold.review === 'waiting'">It is in review. A moderator still has to look at it.</template>
        <template v-else-if="hold.review === 'failed'">The last review did not pass.</template>
        You can talk to the moderators on the withhold page.
        <template v-if="has(rights, 'WithholdReview_Add')">When everything is fixed, ask for a review there.</template>
      </p>
      <p><a class="btn" :href="page">Go to withhold page<Icon name="arrow-right" /></a></p>
    </template>
  </div>
</template>
