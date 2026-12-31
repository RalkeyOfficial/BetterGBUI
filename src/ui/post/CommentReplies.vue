<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { type Comment, replyList } from '../../api/comments';
import { keys } from '../../queries/keys';
import { useList } from '../browse/useList';
import CommentItem from './CommentItem.vue';
import ListMore from './ListMore.vue';

const props = defineProps<{ to: number; /** Written during this visit, the last one first. */ fresh: Comment[] }>();
const list = useList(() => keys.replies(props.to), () => replyList(props.to), false);

watch(() => props.fresh[0], (last) => last && list.add(last), { immediate: true });

/** Of those that are not in the list, because it is loading or failed. */
const changes = ref<Record<number, Comment>>({});
const replies = computed(() => {
  const known = new Set(list.items.value.map((c) => c.key));
  return [...props.fresh.filter((c) => !known.has(c.key)).map((c) => changes.value[c.key] ?? c), ...list.items.value];
});
function change(reply: Comment): void {
  changes.value[reply.key] = reply;
  list.change(reply);
}
</script>

<template>
  <div class="replies">
    <ul><CommentItem v-for="reply in replies" :key="reply.key" :comment="reply" @change="change" /></ul>
    <ListMore :list="list" what="replies" />
  </div>
</template>
