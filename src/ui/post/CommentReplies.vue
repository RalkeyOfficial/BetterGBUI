<script setup lang="ts">
import { replyList } from '../../api/comments';
import { useList } from '../browse/useList';
import CommentItem from './CommentItem.vue';
import ListMore from './ListMore.vue';

const props = defineProps<{ to: number }>();
const list = useList(() => '', () => replyList(props.to), false);
const replies = list.items;
</script>

<template>
  <div class="replies">
    <ul><CommentItem v-for="reply in replies" :key="reply.key" :comment="reply" /></ul>
    <ListMore :list="list" what="replies" />
  </div>
</template>
