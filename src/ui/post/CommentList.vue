<script setup lang="ts">
import { computed, ref } from 'vue';
import { type Comment, commentList, type Order } from '../../api/comments';
import { useList } from '../browse/useList';
import CommentItem from './CommentItem.vue';
import { usePost } from './context';
import ListMore from './ListMore.vue';

const props = defineProps<{ order: Order }>();
const { post } = usePost();
const list = useList(() => props.order, () => commentList(post.model, post.id, props.order), false);
/** Written during this visit. On top, where the one who wrote it sees it. */
const fresh = ref<Comment[]>([]);
const comments = computed(() => [...fresh.value, ...list.items.value.filter((c) => !fresh.value.some((f) => f.key === c.key))]);
const { stale, state } = list;

function change(comment: Comment): void {
  for (const all of [fresh, list.items]) all.value = all.value.map((c) => (c.key === comment.key ? comment : c));
}
const add = (comment: Comment) => (fresh.value = [comment, ...fresh.value]);
defineExpose({ add });
</script>

<template>
  <ul class="thread" :class="{ stale }"><CommentItem v-for="comment in comments" :key="comment.key" :comment="comment" @change="change" /></ul>
  <p v-if="state === 'done' && !comments.length" class="muted">{{ post.model === 'Question' ? 'No answers yet.' : 'No comments yet.' }}</p>
  <ListMore :list="list" what="comments" />
</template>
