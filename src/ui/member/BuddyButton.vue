<script setup lang="ts">
import { computed, ref } from 'vue';
import { answerBuddy, changeBuddy, whoAsked } from '../../api/acts';
import { viewHref } from '../../mode';
import { after } from '../../queries/changes';
import { queryClient } from '../../queries/client';
import { keys } from '../../queries/keys';
import { account } from '../account';
import { useLoad } from '../browse/useLoad';
import { short } from '../format';
import Icon from '../Icon.vue';
import ConfirmButton from '../post/ConfirmButton.vue';
import { useAct } from '../post/useAct';
import { useMember } from './context';

const emit = defineEmits<{ failed: [why: string] }>();
const { profile, change: tell } = useMember();

/** Sent just now, so there is nothing to find out. */
const sent = ref(false);
const self = computed(() => account.value?.id ?? 0);
const key = () => [...keys.member(self.value), 'requests', 'with', profile.id];
const { data, failed } = useLoad(async (signal) => ({ by: await whoAsked(profile.id, self.value, signal) }), key, () => profile.asked && !sent.value && self.value > 0);
/** Who sent the request, null when that is not to be found. */
const by = computed(() => (sent.value ? 'me' : failed.value ? null : data.value?.by));

const both = (me: number) => after.buddy(profile.id, me);
const change = useAct(async () => {
  const ended = profile.buddy;
  const now = await changeBuddy(profile.id, profile);
  sent.value = now.asked;
  if (now.asked) queryClient.setQueryData(key(), { by: 'me' });
  else queryClient.removeQueries({ queryKey: key() });
  tell({ ...now, ...(ended && { buddies: Math.max(0, profile.buddies - 1) }) });
}, both);
let accept = false;
const answer = useAct(async () => {
  await answerBuddy(profile.id, accept);
  queryClient.removeQueries({ queryKey: key() });
  tell({ asked: false, buddy: accept, buddies: profile.buddies + (accept ? 1 : 0) });
}, both);
const busy = computed(() => change.busy.value || answer.busy.value);

async function run(act: typeof change): Promise<void> {
  await act.run();
  emit('failed', act.failed.value);
}
function reply(yes: boolean): void {
  if (busy.value) return;
  accept = yes;
  run(answer);
}
const requestsHref = computed(() => (account.value?.id ? `${viewHref({ name: 'member', id: account.value.id, tab: 'network', part: 'buddies' })}?selectedTab=1` : ''));
</script>

<template>
  <ConfirmButton v-if="profile.buddy" class="btn on" sure="End this friendship?" :disabled="busy" @yes="run(change)"><Icon name="user-check" />Buddies<span class="n">{{ short(profile.buddies) }}</span></ConfirmButton>
  <button v-else-if="!profile.asked" type="button" class="btn" :disabled="busy" @click="run(change)"><Icon name="user-plus" />Add buddy<span class="n">{{ short(profile.buddies) }}</span></button>
  <button v-else-if="by === 'me'" type="button" class="btn on" title="Click to take the request back" :disabled="busy" @click="run(change)"><Icon name="clock" />Request sent</button>
  <span v-else-if="by === 'them'" class="request">
    Wants to be your buddy
    <button type="button" class="btn" :disabled="busy" @click="reply(true)">Accept</button>
    <button type="button" class="btn" :disabled="busy" @click="reply(false)">Decline</button>
  </span>
  <a v-else-if="by === null && requestsHref" class="btn" :href="requestsHref"><Icon name="user-plus" />Buddy request</a>
</template>
