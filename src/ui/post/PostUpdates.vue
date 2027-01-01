<script setup lang="ts">
import { shallowRef, watch } from 'vue';
import { type Update, updateList } from '../../api/postLists';
import { gb } from '../../origin';
import { askAgain } from '../../queries/changes';
import { keys } from '../../queries/keys';
import { account } from '../account';
import MoreBelow from '../browse/MoreBelow.vue';
import { useList } from '../browse/useList';
import Icon from '../Icon.vue';
import UpdateBox from '../posting/UpdateBox.vue';
import { usePost } from './context';
import UpdateItem from './UpdateItem.vue';

const { post } = usePost();
const key = () => [...keys.post(post.model, post.id), 'updates'];
const list = useList(key, () => updateList(post.model, post.id));
const updates = list.items;

/** The one that is being changed. It follows the list, and stays when that no longer gives the right to it. */
const changing = shallowRef<Update | null>(null);
watch(updates, (all) => (changing.value = all.find((one) => one.key === changing.value?.key) ?? changing.value));
function open(update: Update): void {
  changing.value = update;
  // Others can have changed it since the page was loaded.
  askAgain([key()]);
}
</script>

<template>
  <div class="log-page">
    <ul class="log">
      <UpdateItem v-for="update in updates" :key="update.key" :update="update">
        <button v-if="update.mayEdit" type="button" class="file-info" aria-label="Change this update" title="Change this update" @click="open(update)"><Icon name="pencil" /></button>
        <a v-if="update.mayTrash" class="file-info" :href="gb(`/updates/admin/trash/${update.key}`)" aria-label="Delete this update" title="Delete this update"><Icon name="trash-2" /></a>
      </UpdateItem>
    </ul>
    <p v-if="list.state.value === 'done' && !updates.length" class="nothing">There are no updates yet.</p>
    <MoreBelow :list="list" what="updates" />
    <!-- Another account gets its own. -->
    <UpdateBox v-if="changing && account?.id" :key="account.id" :update="changing" :replace="list.change" @close="changing = null" />
  </div>
</template>
