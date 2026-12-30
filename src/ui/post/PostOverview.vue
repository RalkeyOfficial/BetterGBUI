<script setup lang="ts">
import { WITH_TIPS } from '../../api/tips';
import AuthorBox from './AuthorBox.vue';
import BountyBox from './BountyBox.vue';
import CodeBlock from './CodeBlock.vue';
import { usePost } from './context';
import HowToInstall from './HowToInstall.vue';
import LatestUpdate from './LatestUpdate.vue';
import MoreAround from './MoreAround.vue';
import OwnerTips from './OwnerTips.vue';
import PlannedTodos from './PlannedTodos.vue';
import PostComments from './PostComments.vue';
import PostCredits from './PostCredits.vue';
import PostDetails from './PostDetails.vue';
import PostFiles from './PostFiles.vue';
import PostGallery from './PostGallery.vue';
import PostNeeds from './PostNeeds.vue';
import PostNotices from './PostNotices.vue';
import PostText from './PostText.vue';
import PostWinners from './PostWinners.vue';
import PostWorks from './PostWorks.vue';
import ReviewBlock from './ReviewBlock.vue';
import SoundBlock from './SoundBlock.vue';
import VoteBlock from './VoteBlock.vue';

const { post } = usePost();
</script>

<template>
  <div class="columns">
    <div class="main-column">
      <PostNotices />
      <OwnerTips v-if="post.own && WITH_TIPS.includes(post.model)" class="o1" />
      <CodeBlock v-if="post.script" :script="post.script" />
      <PostGallery v-if="post.media.length" />
      <SoundBlock v-if="post.sound" />
      <ReviewBlock v-if="post.review" :review="post.review" />
      <PostWinners v-if="post.bounty?.awards" />
      <PostWorks v-if="post.model === 'Jam' && post.entries" title="Entries" works="Entries" />
      <PostText />
      <VoteBlock v-if="post.vote" :vote="post.vote" />
      <template v-if="post.model === 'Project'"><PostWorks title="WiPs" works="Wips" /><PostWorks title="Finished works" works="FinishedWorks" /></template>
      <LatestUpdate v-if="post.updates" />
      <PlannedTodos v-if="post.todos" />
      <PostComments v-if="post.commentsMode !== 'hidden'" />
    </div>
    <aside class="side-column" aria-label="Files and details">
      <PostFiles v-if="post.files" />
      <HowToInstall v-if="post.files?.length" />
      <BountyBox v-if="post.bounty" :bounty="post.bounty" />
      <PostNeeds />
      <AuthorBox />
      <PostCredits />
      <PostDetails />
      <MoreAround />
    </aside>
  </div>
</template>
