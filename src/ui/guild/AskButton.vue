<script setup lang="ts">
import Icon from '../Icon.vue';
import { say } from '../post/toast';
import { useAct } from '../post/useAct';
import { canAsk, JOINING, useGuild } from './context';

/** Opens the form to join, or the login page for guests. */
const props = defineProps<{ /** The open position it is about. */ skill?: string }>();
const { standing, ask } = useGuild();
const { failed, run } = useAct(async () => ask(props.skill ?? ''));
async function open(): Promise<void> {
  await run();
  if (failed.value) say(failed.value);
}
</script>

<template>
  <button v-if="canAsk(standing)" type="button" class="btn" @click="open"><Icon v-if="!skill" name="user-plus" />{{ JOINING[standing].button }}</button>
</template>
