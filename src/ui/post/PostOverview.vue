<script setup lang="ts">
import AuthorBox from './AuthorBox.vue';
import { usePost } from './context';
import HowToInstall from './HowToInstall.vue';
import MoreAround from './MoreAround.vue';
import PostCredits from './PostCredits.vue';
import PostDetails from './PostDetails.vue';
import PostFiles from './PostFiles.vue';
import PostGallery from './PostGallery.vue';
import PostNeeds from './PostNeeds.vue';
import PostNotices from './PostNotices.vue';
import PostText from './PostText.vue';

const { post } = usePost();
</script>

<template>
  <div class="columns">
    <div class="main-column">
      <PostNotices />
      <PostGallery v-if="post.media.length" />
      <PostText />
    </div>
    <aside class="side-column" aria-label="Files and details">
      <PostFiles v-if="post.files" />
      <HowToInstall v-if="post.files?.length" />
      <PostNeeds />
      <AuthorBox />
      <PostCredits />
      <PostDetails />
      <MoreAround />
    </aside>
  </div>
</template>
