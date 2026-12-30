<script setup lang="ts">
import { type Comment, commentList, type Order } from '../../api/comments';
import { useList } from '../browse/useList';
import CommentItem from './CommentItem.vue';
import { usePost } from './context';
import ListMore from './ListMore.vue';

const props = defineProps<{ order: Order }>();
const { post } = usePost();
const list = useList(() => props.order, () => commentList(post.model, post.id, props.order), false);
const comments = list.items;
const { stale, state } = list;

const change = (comment: Comment) => (comments.value = comments.value.map((c) => (c.key === comment.key ? comment : c)));
/** On top, where the one who wrote it sees it. */
const add = (comment: Comment) => (comments.value = [comment, ...comments.value]);
defineExpose({ add });
</script>

<template>
  <ul class="thread" :class="{ stale }"><CommentItem v-for="comment in comments" :key="comment.key" :comment="comment" @change="change" /></ul>
  <p v-if="state === 'done' && !comments.length" class="muted">{{ post.model === 'Question' ? 'No answers yet.' : 'No comments yet.' }}</p>
  <ListMore :list="list" what="comments" />
</template>
