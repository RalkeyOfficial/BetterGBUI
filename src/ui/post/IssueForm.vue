<script setup lang="ts">
import { ref, watch } from 'vue';
import { addIssue } from '../../api/acts';
import { after } from '../../queries/changes';
import { readDraft, writeDraft } from '../editor/draft';
import { usePost } from './context';
import { useAct } from './useAct';

const props = defineProps<{ /** Where the draft belongs. */ place: string }>();
const emit = defineEmits<{ added: []; close: [] }>();
const { post } = usePost();

const said = ref(readDraft(props.place)?.text ?? '');
watch(said, (text) => writeDraft(props.place, { text, pictures: [] }), { flush: 'sync' });
const { busy, failed, run } = useAct(async () => {
  await addIssue(post.model, post.id, said.value.trim());
  writeDraft(props.place, null);
}, () => after.part(post.model, post.id, 'issues'));
async function send(): Promise<void> {
  if (await run()) emit('added');
}
function close(): void {
  writeDraft(props.place, null);
  emit('close');
}
</script>

<template>
  <form class="card ask add-issue" @submit.prevent="send">
    <label>What goes wrong, and when<textarea v-model="said" rows="5" required /></label>
    <p v-if="failed" role="alert" class="bad">{{ failed }}</p>
    <div class="vote-acts"><button type="submit" class="btn main" :disabled="busy || !said.trim()">Add issue</button><button type="button" class="btn" @click="close">Cancel</button></div>
  </form>
</template>
