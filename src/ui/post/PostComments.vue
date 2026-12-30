<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue';
import type { Order } from '../../api/comments';
import { addComment, type Said } from '../../api/writing';
import { gb } from '../../origin';
import Choices from '../browse/Choices.vue';
import { readDraft, sending } from '../editor/draft';
import PostEditor from '../editor/PostEditor.vue';
import { full } from '../format';
import Icon from '../Icon.vue';
import CommentList from './CommentList.vue';
import { isMember, may, usePost } from './context';
import { useNear } from './useNear';

const { post, rights } = usePost();
const root = useTemplateRef('root');
const near = useNear(root);
const list = useTemplateRef('list');
const order = ref<Order>('popular');

const place = `${post.model}/${post.id}`;
const writing = ref(false);
// A draft comes and goes with the editor, and with a comment that was still being sent.
const begun = computed(() => !writing.value && sending.size >= 0 && readDraft(place) !== null);
const mayWrite = computed(() => isMember.value && post.commentsMode === 'open' && may(rights.value, 'Post_Add'));

async function send(said: Said): Promise<void> {
  const made = await addComment(post.model, post.id, said);
  post.comments++;
  if (made) list.value?.add(made);
}
function close(): void {
  writing.value = false;
  nextTick(() => root.value?.querySelector<HTMLElement>('.add-comment')?.focus({ preventScroll: true }));
}
</script>

<template>
  <section ref="root" class="comments" data-part="comments" aria-label="Comments">
    <div class="head">
      <h2>Comments <span class="muted">{{ full(post.comments) }}</span></h2>
      <Choices v-if="post.comments > 1" v-model="order" label="Order of the comments" :options="[{ value: 'popular', name: 'Popular' }, { value: 'newest', name: 'Newest' }]" />
      <button v-if="mayWrite && !writing" type="button" class="btn add-comment" @click="writing = true"><Icon name="message-square" />{{ begun ? 'Go on with your comment' : 'Add comment' }}</button>
    </div>
    <p v-if="post.commentsMode === 'locked'" class="muted locked"><Icon name="lock" />Comments are locked. You can read them, but not add any.</p>
    <p v-else-if="!isMember" class="muted"><a class="link" :href="gb('/members/account/login')">Log in</a> to add a comment.</p>
    <PostEditor v-if="mayWrite && writing" :place="place" label="Add a comment" send="Post comment" :asks="post.asks" :asker="post.by?.name ?? 'The author'" :act="send" @close="close" />
    <CommentList v-if="near" ref="list" :order="order" />
  </section>
</template>
