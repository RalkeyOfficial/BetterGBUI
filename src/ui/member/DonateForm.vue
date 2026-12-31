<script setup lang="ts">
import { computed, ref } from 'vue';
import { donate } from '../../api/acts';
import { after } from '../../queries/changes';
import { account } from '../account';
import { amount } from '../format';
import ModalBox from '../post/ModalBox.vue';
import { say } from '../post/toast';
import { useAct } from '../post/useAct';
import { useMember } from './context';

const emit = defineEmits<{ close: [] }>();
const { profile } = useMember();

/** Empty when the field holds no number. */
const points = ref<number | ''>('');
const message = ref('');
const own = computed(() => account.value?.points ?? 0);
const possible = computed(() => typeof points.value === 'number' && Number.isInteger(points.value) && points.value >= 1 && points.value <= own.value);
const { busy, failed, run } = useAct(async () => {
  const given = points.value as number;
  say((await donate(profile.id, given, message.value.trim())) || `You donated ${amount(given, 'point')} to ${profile.name}.`);
  emit('close');
}, (me) => after.points(profile.id, me));
const submit = () => possible.value && run();
</script>

<template>
  <ModalBox :title="`Donate points to ${profile.name}`" @close="$emit('close')">
    <form class="ask" novalidate @submit.prevent="submit">
      <label>How many<input v-model="points" type="number" min="1" step="1" :max="own" required aria-describedby="donate-own" /></label>
      <small id="donate-own">You have {{ amount(own, 'point') }}.</small>
      <label>Message<textarea v-model="message" rows="4" required aria-describedby="donate-seen" /></label>
      <small id="donate-seen">{{ profile.name }} sees this message in the notification.</small>
      <p v-if="failed" role="alert" class="bad">{{ failed }}</p>
      <button type="submit" class="btn main" :disabled="busy || !possible || !message.trim()">Donate {{ possible ? `${amount(points as number, 'point')} ` : '' }}to {{ profile.name }}</button>
    </form>
  </ModalBox>
</template>
