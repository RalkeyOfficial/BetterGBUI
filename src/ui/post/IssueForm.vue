<script setup lang="ts">
import { ref } from 'vue';
import { addIssue } from '../../api/acts';
import { usePost } from './context';
import { useAct } from './useAct';

const emit = defineEmits<{ added: []; close: [] }>();
const { post } = usePost();

const said = ref('');
const { busy, failed, run } = useAct(async () => {
  await addIssue(post.model, post.id, said.value.trim());
  emit('added');
});
</script>

<template>
  <form class="card ask add-issue" @submit.prevent="run">
    <label>What goes wrong, and when<textarea v-model="said" rows="5" required /></label>
    <p v-if="failed" role="alert" class="bad">{{ failed }}</p>
    <div class="vote-acts"><button type="submit" class="btn main" :disabled="busy || !said.trim()">Add issue</button><button type="button" class="btn" @click="$emit('close')">Cancel</button></div>
  </form>
</template>
