<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { joinGuild } from '../../api/acts';
import { after } from '../../queries/changes';
import PartFailed from '../browse/PartFailed.vue';
import ModalBox from '../post/ModalBox.vue';
import { say } from '../post/toast';
import { useAct } from '../post/useAct';
import { canAsk, useGuild } from './context';
import RuleList from './RuleList.vue';

const props = defineProps<{ /** The open position it is about, or nothing. */ skill: string }>();
const emit = defineEmits<{ close: [] }>();
const { guild, change, refresh, standing, rules } = useGuild();
const { model, id, name } = guild;
const { data: known, failed: unruled, retry } = rules;

const reason = ref(props.skill && `For the open position: ${props.skill}. `);
const accepted = ref(false);
/** Joining right away needs no reason. */
const asks = computed(() => guild.join !== 'now');
const ready = computed(() => canAsk(standing.value) && known.value !== null && (!known.value.length || accepted.value) && (guild.join !== 'reason' || reason.value.trim() !== ''));

const { busy, failed, run } = useAct(async () => {
  const asked = asks.value;
  await joinGuild(model, id, { ...(asked && { reason: reason.value.trim() }), ...(known.value!.length && { accepted: accepted.value }) });
  change(asked ? { asked: true } : { joined: true, members: guild.members + 1 });
  say(asked ? `Your request to join ${name} is sent.` : `You are now a member of ${name}.`);
}, (me) => after.guild(model, id, me));

async function send(): Promise<void> {
  if (!ready.value) return;
  await run();
  // GameBanana's answer does not say how it ended, and what was known here can be why it refused.
  refresh();
}
// A yes was for the rules as they were.
watch(known, (now, before) => before && String(now) !== String(before) && (accepted.value = false));
watch(standing, (now) => (now === 'asked' || now === 'member' || now === 'leader') && emit('close'));
</script>

<template>
  <ModalBox :title="`${asks ? 'Ask to join' : 'Join'}: ${name}`" :locked="busy" @close="$emit('close')">
    <form class="ask guild-form" @submit.prevent="send">
      <label v-if="asks">
        <span>Why do you want to join? {{ guild.join === 'reason' ? 'Required' : 'Optional' }}</span>
        <textarea v-model="reason" autofocus rows="5" :required="guild.join === 'reason'" />
        <small>What you made, what you are good at, and links to your work. The leaders read this.</small>
      </label>
      <p v-else>Anyone can join. You are a member right away.</p>
      <PartFailed v-if="unruled" what="Their rules" @retry="retry" />
      <p v-else-if="!known" class="muted" role="status">Looking for their rules…</p>
      <template v-else-if="known.length">
        <h3>Their rules</h3>
        <RuleList :rules="known" />
        <label class="toggle"><input v-model="accepted" type="checkbox" />I have read and accept the rules</label>
      </template>
      <p v-if="failed" role="alert" class="bad">{{ failed }}</p>
      <span class="guild-form-end">
        <button type="submit" class="btn main" :disabled="busy || !ready">{{ asks ? 'Send request' : 'Join' }}</button>
        <button type="button" class="btn" :disabled="busy" @click="$emit('close')">Cancel</button>
      </span>
    </form>
  </ModalBox>
</template>
