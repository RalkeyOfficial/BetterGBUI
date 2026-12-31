<script setup lang="ts">
import { updateList } from '../../api/postLists';
import { sectionOf } from '../../nav/sections';
import { original } from '../../origin';
import { keys } from '../../queries/keys';
import MoreBelow from '../browse/MoreBelow.vue';
import { useList } from '../browse/useList';
import Icon from '../Icon.vue';
import { has, usePost } from './context';
import UpdateItem from './UpdateItem.vue';

const { post, rights } = usePost();
const list = useList(() => [...keys.post(post.model, post.id), 'updates'], () => updateList(post.model, post.id));
const updates = list.items;
</script>

<template>
  <div class="log-page">
    <p v-if="has(rights, 'Update_Add')" class="log-acts"><a class="btn" :href="original(`/${sectionOf(post.model).slug}/updates/${post.id}`)"><Icon name="refresh-cw" />Add or change updates</a></p>
    <ul class="log"><UpdateItem v-for="update in updates" :key="update.key" :update="update" /></ul>
    <p v-if="list.state.value === 'done' && !updates.length" class="nothing">There are no updates yet.</p>
    <MoreBelow :list="list" what="updates" />
  </div>
</template>
