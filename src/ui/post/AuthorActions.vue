<script setup lang="ts">
import { ref } from 'vue';
import { changeBuddy } from '../../api/acts';
import { after } from '../../queries/changes';
import ConfirmButton from './ConfirmButton.vue';
import { may, usePost } from './context';
import FollowButton from './FollowButton.vue';
import ThankMenu from './ThankMenu.vue';
import { useAct } from './useAct';

const { post, rights, change } = usePost();

const refused = ref('');
const buddy = useAct(async () => {
  const by = post.by!;
  change({ by: { ...by, ...(await changeBuddy(by.id, by)) } });
}, (me) => after.buddy(post.by!.id, me));

async function befriend(): Promise<void> {
  await buddy.run();
  refused.value = buddy.failed.value;
}
</script>

<template>
  <div class="row-acts">
    <FollowButton plain model="Member" :id="post.by!.id" :subscription="post.by!.subscription" :subscribers="post.by!.subscribers" :done="(now) => change({ by: { ...post.by!, ...now } })" @failed="refused = $event" />
    <ThankMenu v-if="may(rights, 'Thank_Add')" />
    <ConfirmButton v-if="post.by!.buddy" class="btn on" sure="End this friendship?" :disabled="buddy.busy.value" @yes="befriend">Buddies</ConfirmButton>
    <button v-else type="button" class="btn" :disabled="buddy.busy.value" @click="befriend">{{ post.by!.asked ? 'Take request back' : 'Add buddy' }}</button>
  </div>
  <p v-if="refused" role="alert" class="bad">{{ refused }}</p>
</template>
