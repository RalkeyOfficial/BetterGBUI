<script setup lang="ts">
import { computed, ref } from 'vue';
import { answerBuddy, changeBuddy, whoAsked } from '../../api/acts';
import { viewHref } from '../../mode';
import { after } from '../../queries/changes';
import { account, refreshAccount } from '../account';
import { short } from '../format';
import Icon from '../Icon.vue';
import ConfirmButton from '../post/ConfirmButton.vue';
import { useAct } from '../post/useAct';
import { useMember } from './context';

const emit = defineEmits<{ failed: [why: string] }>();
const { profile } = useMember();

/** Who sent the request, null when that is not to be found. */
const by = ref<'me' | 'them' | null>();
if (profile.asked) {
  (async () => {
    const self = (account.value ?? (await refreshAccount())).id;
    by.value = self ? await whoAsked(profile.id, self) : null;
  })().catch(() => (by.value = null));
}

const both = (me: number) => after.buddy(profile.id, me);
const change = useAct(async () => {
  const ended = profile.buddy;
  Object.assign(profile, await changeBuddy(profile.id, profile));
  if (profile.asked) by.value = 'me';
  if (ended) profile.buddies = Math.max(0, profile.buddies - 1);
}, both);
let accept = false;
const answer = useAct(async () => {
  await answerBuddy(profile.id, accept);
  Object.assign(profile, { asked: false, buddy: accept, buddies: profile.buddies + (accept ? 1 : 0) });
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
