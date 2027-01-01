<script setup lang="ts">
import { shallowRef, watch } from 'vue';
import { nameOf, type Update, updateList } from '../../api/postLists';
import { gb } from '../../origin';
import { keys } from '../../queries/keys';
import { account } from '../account';
import MoreBelow from '../browse/MoreBelow.vue';
import { useList } from '../browse/useList';
import Icon from '../Icon.vue';
import UpdateBox from '../posting/UpdateBox.vue';
import { isMember, usePost } from './context';
import UpdateItem from './UpdateItem.vue';

const { post } = usePost();
const list = useList(() => [...keys.post(post.model, post.id), 'updates'], () => updateList(post.model, post.id));
const updates = list.items;

const changing = shallowRef<Update | null>(null);
// The next one may not be allowed to change it.
watch(() => account.value?.id, () => (changing.value = null));
</script>

<template>
  <div class="log-page">
    <ul class="log">
      <UpdateItem v-for="update in updates" :key="update.key" :update="update">
        <button v-if="isMember && update.mayEdit" type="button" class="file-info" :aria-label="`Change: ${nameOf(update)}`" title="Change" @click="changing = update"><Icon name="pencil" /></button>
        <a v-if="update.mayTrash" class="file-info" :href="gb(`/updates/admin/trash/${update.key}`)" :aria-label="`Delete: ${nameOf(update)}`" title="Delete"><Icon name="trash-2" /></a>
      </UpdateItem>
    </ul>
    <p v-if="list.state.value === 'done' && !updates.length" class="nothing">There are no updates yet.</p>
    <MoreBelow :list="list" what="updates" />
    <!-- Another account gets its own. -->
    <UpdateBox v-if="changing && account?.id" :key="account.id" :update="changing" :list="list" @close="changing = null" />
  </div>
</template>
