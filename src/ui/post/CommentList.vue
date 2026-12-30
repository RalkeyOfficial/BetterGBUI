<script setup lang="ts">
import { commentList, type Order } from '../../api/comments';
import { useList } from '../browse/useList';
import CommentItem from './CommentItem.vue';
import { usePost } from './context';
import ListMore from './ListMore.vue';

const props = defineProps<{ order: Order }>();
const { post } = usePost();
const list = useList(() => props.order, () => commentList(post.model, post.id, props.order), false);
const comments = list.items;
const { stale, state } = list;
</script>

<template>
  <ul class="thread" :class="{ stale }"><CommentItem v-for="comment in comments" :key="comment.key" :comment="comment" /></ul>
  <p v-if="state === 'done' && !comments.length" class="muted">{{ post.model === 'Question' ? 'No answers yet.' : 'No comments yet.' }}</p>
  <ListMore :list="list" what="comments" />
</template>
