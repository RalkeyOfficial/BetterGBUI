<script setup lang="ts">
import { computed, ref } from 'vue';
import { type Comment, replyList } from '../../api/comments';
import { keys } from '../../queries/keys';
import { useList } from '../browse/useList';
import CommentItem from './CommentItem.vue';
import ListMore from './ListMore.vue';

const props = defineProps<{ to: number; fresh: Comment[] }>();
const list = useList(() => keys.replies(props.to), () => replyList(props.to), false);

const changes = ref<Record<number, Comment>>({});
const replies = computed(() => {
  const known = new Set(list.items.value.map((c) => c.key));
  return [...props.fresh.filter((c) => !known.has(c.key)), ...list.items.value].map((c) => changes.value[c.key] ?? c);
});
</script>

<template>
  <div class="replies">
    <ul><CommentItem v-for="reply in replies" :key="reply.key" :comment="reply" @change="changes[$event.key] = $event" /></ul>
    <ListMore :list="list" what="replies" />
  </div>
</template>
