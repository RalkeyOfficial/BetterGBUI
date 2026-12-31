<script setup lang="ts">
import { computed } from 'vue';
import { gb } from '../../origin';
import ReplyList from '../browse/ReplyList.vue';
import MemberFace from '../post/MemberFace.vue';
import MemberName from '../post/MemberName.vue';
import RichText from '../post/RichText.vue';
import TimeAgo from '../post/TimeAgo.vue';
import { useMember } from './context';
import { sectionChips } from './sectionChips';

const { profile, counts } = useMember();
const models = computed(() => sectionChips(profile.id, counts.value).map((chip) => chip.model));
</script>

<template>
  <section class="part">
    <h2 class="sr">Discussions</h2>
    <p class="about-list muted">The latest comments on what {{ profile.own ? 'you' : profile.name }} posted.</p>
    <ReplyList v-slot="{ reply }" :models="models" :member="profile.id">
      <MemberFace v-if="reply.by" :who="reply.by" />
      <span v-else />
      <div>
        <p class="writer">
          <a v-if="reply.by" :href="reply.by.url"><MemberName :who="reply.by" /></a>
          <b v-else>Someone</b>
          <span><span class="muted">on</span> <a class="link" :href="gb(`/posts/${reply.key}`)">{{ reply.entry.name }}</a></span>
          <small><TimeAgo :at="reply.at" /></small>
        </p>
        <!-- Pictures below something sensitive can be sensitive too. -->
        <p v-if="reply.entry.covered">{{ reply.said || 'Posted a picture.' }}</p>
        <RichText v-else :html="reply.html || 'Posted a picture.'" />
      </div>
    </ReplyList>
  </section>
</template>
