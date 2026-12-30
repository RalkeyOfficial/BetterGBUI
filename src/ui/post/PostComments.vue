<script setup lang="ts">
import { ref, useTemplateRef } from 'vue';
import type { Order } from '../../api/comments';
import { gb } from '../../origin';
import Choices from '../browse/Choices.vue';
import { full } from '../format';
import Icon from '../Icon.vue';
import CommentList from './CommentList.vue';
import { isMember, usePost } from './context';
import { useNear } from './useNear';

const { post } = usePost();
const near = useNear(useTemplateRef('root'));
const order = ref<Order>('popular');
</script>

<template>
  <section ref="root" class="comments" data-part="comments" aria-label="Comments">
    <div class="head">
      <h2>Comments <span class="muted">{{ full(post.comments) }}</span></h2>
      <Choices v-if="post.comments > 1" v-model="order" label="Order of the comments" :options="[{ value: 'popular', name: 'Popular' }, { value: 'newest', name: 'Newest' }]" />
    </div>
    <p v-if="post.commentsMode === 'locked'" class="muted locked"><Icon name="lock" />Comments are locked. You can read them, but not add any.</p>
    <p v-else-if="!isMember" class="muted"><a class="link" :href="gb('/members/account/login')">Log in</a> to add a comment.</p>
    <CommentList v-if="near" :order="order" />
  </section>
</template>
