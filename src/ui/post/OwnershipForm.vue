<script setup lang="ts">
import { ref } from 'vue';
import { requestOwnership } from '../../api/acts';
import { kindOf, usePost } from './context';
import ModalBox from './ModalBox.vue';
import { say } from './toast';
import { useAct } from './useAct';

const emit = defineEmits<{ close: [] }>();
const { post } = usePost();

const reason = ref('');
const { busy, failed, run } = useAct(async () => {
  await requestOwnership(post.model, post.id, reason.value.trim());
  say('Your request is sent.');
  emit('close');
});
</script>

<template>
  <ModalBox title="Request ownership" @close="$emit('close')">
    <form class="ask" @submit.prevent="run">
      <p>If you made this {{ kindOf(post.model) }}, or take care of it now, GameBanana's moderators can put it in your name.</p>
      <label>Why it should be yours<textarea v-model="reason" rows="5" required /></label>
      <p v-if="failed" role="alert" class="bad">{{ failed }}</p>
      <button type="submit" class="btn main" :disabled="busy || !reason.trim()">Send the request</button>
    </form>
  </ModalBox>
</template>
