<script setup lang="ts">
import Icon from '../Icon.vue';
import { useAct } from '../post/useAct';
import { canAsk, JOINING, useGuild } from './context';

/** Opens the form to join, or the login page for guests. */
const props = defineProps<{ /** The open position it is about. */ skill?: string }>();
const { standing, ask } = useGuild();
const { run } = useAct(async () => ask(props.skill ?? ''));
</script>

<template>
  <button v-if="canAsk(standing)" type="button" class="btn" @click="run"><Icon v-if="!skill" name="user-plus" />{{ JOINING[standing].button }}</button>
</template>
