<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { type Comment, commentList, type Order } from '../../api/comments';
import { keys } from '../../queries/keys';
import { useList } from '../browse/useList';
import CommentItem from './CommentItem.vue';
import { useTalk } from './context';
import ListMore from './ListMore.vue';

const props = defineProps<{ order: Order }>();
const { talk, change: tell } = useTalk();
const list = useList(() => [...keys.comments(talk.model, talk.id), props.order], () => commentList(talk.model, talk.id, props.order), false);
/** Written during this visit. On top in every order, where the one who wrote it sees it, also while the others are loading. */
const fresh = ref<Comment[]>([]);
const comments = computed(() => [...fresh.value, ...list.items.value.filter((c) => !fresh.value.some((f) => f.key === c.key))]);
const { stale, state } = list;
// A profile does not say how many there are.
watch(list.total, (total) => talk.model === 'Member' && tell({ comments: total }), { immediate: true });

function change(comment: Comment): void {
  fresh.value = fresh.value.map((c) => (c.key === comment.key ? comment : c));
  list.change(comment);
}
function add(comment: Comment): void {
  fresh.value = [comment, ...fresh.value];
  list.add(comment);
}
defineExpose({ add });
</script>

<template>
  <ul class="thread" :class="{ stale }"><CommentItem v-for="comment in comments" :key="comment.key" :comment="comment" @change="change" /></ul>
  <p v-if="state === 'done' && !comments.length" class="muted">{{ talk.model === 'Question' ? 'No answers yet.' : 'No comments yet.' }}</p>
  <ListMore :list="list" what="comments" />
</template>
