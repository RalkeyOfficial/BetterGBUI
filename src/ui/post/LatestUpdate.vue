<script setup lang="ts">
import { updateList } from '../../api/postLists';
import { viewHref } from '../../mode';
import { keys } from '../../queries/keys';
import PartFailed from '../browse/PartFailed.vue';
import { useFirstPage } from '../browse/useList';
import Icon from '../Icon.vue';
import { usePost } from './context';
import UpdateItem from './UpdateItem.vue';

const { post } = usePost();
const { data: updates, failed, retry } = useFirstPage(() => [...keys.post(post.model, post.id), 'updates'], () => updateList(post.model, post.id));
</script>

<template>
  <PartFailed v-if="failed" class="o5" what="The latest update" @retry="retry" />
  <section v-else-if="updates?.items.length" class="o5">
    <h2>Latest update</h2>
    <ul class="log"><UpdateItem :update="updates.items[0]!" /></ul>
    <a v-if="post.updates > 1" class="more-btn" :href="viewHref({ name: 'post', model: post.model, id: post.id, tab: 'updates' })"><Icon name="refresh-cw" />All {{ post.updates }} updates</a>
  </section>
</template>
