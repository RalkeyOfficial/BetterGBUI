<script setup lang="ts">
import { cancelJoin, leaveGuild } from '../../api/acts';
import { original } from '../../origin';
import { sectionOf } from '../../nav/sections';
import { after } from '../../queries/changes';
import { account } from '../account';
import Icon from '../Icon.vue';
import MenuButton from '../MenuButton.vue';
import ConfirmButton from '../post/ConfirmButton.vue';
import { kindOf } from '../post/context';
import { say } from '../post/toast';
import { type Act, useAct } from '../post/useAct';
import AskButton from './AskButton.vue';
import { JOINING, useGuild } from './context';

const emit = defineEmits<{ failed: [why: string] }>();
const { guild, change, refresh, standing } = useGuild();
const { model, id, name } = guild;

const changes = (me: number) => after.guild(model, id, me);
const leave = useAct(async () => {
  await leaveGuild(account.value!.id!, model, id);
  change({ joined: false, members: Math.max(0, guild.members - 1) });
  say(`You left ${name}.`);
}, changes);
const cancel = useAct(async () => {
  await cancelJoin(model, id);
  change({ asked: false });
  say(`Your request to join ${name} is cancelled.`);
}, changes);

async function run(act: Act): Promise<void> {
  await act.run();
  emit('failed', act.failed.value);
  refresh();
}
</script>

<template>
  <MenuButton v-if="standing === 'member'" label="Member" icon="check" fixed>
    <ConfirmButton class="danger" sure="Leave? Click again" :disabled="leave.busy.value" @yes="run(leave)"><Icon name="log-out" />Leave this {{ kindOf(model) }}</ConfirmButton>
  </MenuButton>
  <MenuButton v-else-if="standing === 'asked'" label="Request sent" icon="clock" fixed>
    <button type="button" :disabled="cancel.busy.value" @click="run(cancel)"><Icon name="x" />Cancel the request</button>
  </MenuButton>
  <button v-else-if="standing === 'closed'" type="button" class="btn" disabled>{{ JOINING.closed.button }}</button>
  <a v-else-if="standing === 'unknown'" class="btn main" :href="original(`/${sectionOf(model).slug}/join/${id}`)"><Icon name="user-plus" />{{ JOINING.unknown.button }}</a>
  <AskButton v-else class="main" />
</template>
