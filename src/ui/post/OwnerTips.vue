<script setup lang="ts">
import { ref } from 'vue';
import { loadTips, removeTip, type Tip, toggleTip } from '../../api/tips';
import { plainText } from '../../nav/html';
import { write } from '../../queries/changes';
import { keys } from '../../queries/keys';
import { useLoad } from '../browse/useLoad';
import Icon from '../Icon.vue';
import ConfirmButton from './ConfirmButton.vue';
import { usePost } from './context';
import PostNotice from './PostNotice.vue';
import RichText from './RichText.vue';
import { useAct } from './useAct';

const { post } = usePost();
const tipsKey = [...keys.post(post.model, post.id), 'tips'];
// An extra. Without it, the page still works.
const { data: tips } = useLoad((signal) => loadTips(post.model, post.id, signal), () => tipsKey);

const picked = ref<Tip | null>(null);
const toggle = useAct(async () => {
  const { id } = picked.value!;
  const done = await toggleTip(id);
  await write<Tip[]>(tipsKey, (all) => all.map((tip) => (tip.id === id ? { ...tip, done: done ?? !tip.done } : tip)));
}, () => [tipsKey]);
const remove = useAct(async () => {
  const { id } = picked.value!;
  await removeTip(id);
  await write<Tip[]>(tipsKey, (all) => all.filter((tip) => tip.id !== id));
}, () => [tipsKey]);

function run(act: typeof toggle, tip: Tip): void {
  if (toggle.busy.value || remove.busy.value) return;
  picked.value = tip;
  toggle.failed.value = '';
  remove.failed.value = '';
  act.run();
}
</script>

<template>
  <PostNotice v-if="tips?.length" tone="calm" icon="lightbulb" title="Tips from the moderators">
    <p class="muted">They can help your post become popular, but you don't have to follow them. Only you can see them.</p>
    <ul class="tips">
      <li v-for="tip in tips" :key="tip.id" :class="{ done: tip.done }">
        <input type="checkbox" :checked="tip.done" :aria-label="plainText(tip.text)" :disabled="toggle.busy.value || remove.busy.value" @click.prevent="run(toggle, tip)" />
        <div><RichText :html="tip.text" /><small v-if="tip.by">{{ tip.by }}</small></div>
        <ConfirmButton class="btn" sure="Yes, remove it" :disabled="toggle.busy.value || remove.busy.value" @yes="run(remove, tip)"><Icon name="trash-2" /><span class="sr">Remove the tip "{{ plainText(tip.text) }}"</span></ConfirmButton>
      </li>
    </ul>
    <p v-if="toggle.failed.value || remove.failed.value" role="alert" class="bad">{{ toggle.failed.value || remove.failed.value }}</p>
  </PostNotice>
</template>
