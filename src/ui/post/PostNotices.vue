<script setup lang="ts">
import { computed } from 'vue';
import type { IconName } from '../icons';
import { kindOf, usePost } from './context';
import HoldNotice from './HoldNotice.vue';
import PostNotice from './PostNotice.vue';
import RichText from './RichText.vue';

const { post } = usePost();
const kind = computed(() => kindOf(post.model));

/** How far a question, request, jam or idea has come. */
const state = computed((): { icon: IconName; title: string; text: string } | null => {
  const now = post.state.toLowerCase();
  if (post.model === 'Question') {
    if (now === 'solved') return { icon: 'circle-check', title: 'Solved', text: 'The asker chose an answer that solved it.' };
    return { icon: 'circle-help', title: now === 'answered' ? 'Answered, but not solved' : 'Not answered yet', text: `No solution has been chosen.${post.own ? '' : ' You can still post your own answer.'}` };
  }
  if (!now || now === 'unknown' || !['Request', 'Jam', 'Idea'].includes(post.model)) return null;
  if (post.model === 'Request' && now === 'expired') return { icon: 'clock', title: 'This request has expired', text: 'Its delivery deadline has passed.' };
  if (post.model === 'Jam') return post.stateText ? { icon: 'trophy', title: now === 'ended' ? 'This jam has ended' : `This jam: ${now}`, text: '' } : null;
  return post.model === 'Idea' || post.stateText ? { icon: 'info', title: `This ${kind.value}: ${now}`, text: '' } : null;
});
const nothing = computed(
  () =>
    !post.withheld && !post.trashed && !post.isPrivate && !post.moderators && post.obsolete === null && !post.oldCategory && !post.paid && !post.ratings.length && !state.value && !post.contest && !post.announcement,
);
</script>

<template>
  <div v-if="!nothing" class="notices o1">
    <PostNotice v-if="post.trashed" tone="bad" icon="trash-2" :title="`This ${kind} was removed`"><p>{{ post.trashed.reason || 'Only you and the moderators can still see it.' }}</p></PostNotice>
    <PostNotice v-if="post.withheld" tone="bad" icon="pause" :title="`This ${kind} is withheld`"><HoldNotice /></PostNotice>
    <PostNotice v-if="post.isPrivate" icon="lock" :title="`This ${kind} is private`"><p>Others only get to see its name.</p></PostNotice>
    <PostNotice v-if="post.moderators" tone="bad" icon="megaphone" title="From the moderators"><RichText :html="post.moderators" /></PostNotice>
    <PostNotice v-if="post.obsolete !== null" icon="triangle-alert" :title="`This ${kind} is obsolete`">
      <RichText v-if="post.obsolete" :html="post.obsolete" />
      <p v-else>It may no longer work, or hold outdated information. It is kept for the archive.</p>
    </PostNotice>
    <PostNotice v-if="post.oldCategory" icon="folder" title="Its category is obsolete"><p>GameBanana no longer uses this category for new posts.</p></PostNotice>
    <PostNotice v-if="post.paid" tone="calm" icon="hand-coins" title="Has a paid option"><p>What you can download here is free. More can be bought elsewhere.</p></PostNotice>
    <PostNotice v-if="post.ratings.length" tone="calm" icon="eye-off" title="Sensitive content"><ul class="labels"><li v-for="rating in post.ratings" :key="rating" class="label-chip">{{ rating }}</li></ul></PostNotice>
    <PostNotice v-if="state" tone="calm" :icon="state.icon" :title="state.title"><RichText v-if="post.stateText" :html="post.stateText" /><p v-else-if="state.text">{{ state.text }}</p></PostNotice>
    <PostNotice v-if="post.contest" tone="calm" icon="trophy" :title="post.contest.place || 'Took part in a contest'">
      <p><a class="link" :href="post.contest.url || undefined">{{ post.contest.name }}</a></p>
      <p v-if="post.contest.said">“{{ post.contest.said }}”</p>
    </PostNotice>
    <PostNotice v-if="post.announcement" tone="calm" icon="megaphone" :title="`From ${post.by!.name}`"><RichText :html="post.announcement" /></PostNotice>
  </div>
</template>
