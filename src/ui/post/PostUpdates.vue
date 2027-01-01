<script setup lang="ts">
import { updateList } from '../../api/postLists';
import { keys } from '../../queries/keys';
import MoreBelow from '../browse/MoreBelow.vue';
import { useList } from '../browse/useList';
import { usePost } from './context';
import UpdateItem from './UpdateItem.vue';

const { post } = usePost();
const list = useList(() => [...keys.post(post.model, post.id), 'updates'], () => updateList(post.model, post.id));
const updates = list.items;
</script>

<template>
  <div class="log-page">
    <ul class="log"><UpdateItem v-for="update in updates" :key="update.key" :update="update" /></ul>
    <p v-if="list.state.value === 'done' && !updates.length" class="nothing">There are no updates yet.</p>
    <MoreBelow :list="list" what="updates" />
  </div>
</template>
