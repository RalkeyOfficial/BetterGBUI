<script setup lang="ts">
import { computed } from 'vue';
import type { StyleState } from '../../style/worn';
import { gb } from '../../origin';
import { account } from '../account';
import Choices from '../browse/Choices.vue';
import Icon from '../Icon.vue';

const props = defineProps<{ /** Such as "you have", for when we do not know whether there is one. */ has: string; /** Such as "Your own style". */ title: string; /** What to call the link to GameBanana's version. */ theirs: string; href: string; /** Whether the visitor turned it off on GameBanana. */ turnedOff: boolean; state: StyleState }>();
const emit = defineEmits<{ choose: [on: boolean]; retry: [] }>();

const CHOICES = [{ value: 'on', name: 'On' }, { value: 'off', name: 'Off' }] as const;
const chosen = computed({
  get: () => (props.state === 'off' ? 'off' : 'on'),
  set: (value) => emit('choose', value === 'on'),
});
</script>

<template>
  <div v-if="state !== 'none'" class="looks">
    <Icon name="paintbrush" />
    <span v-if="state === 'unknown'">Could not find out whether {{ has }} a style.</span>
    <span v-else>{{ title }}<template v-if="state === 'failed'"> could not be copied.</template></span>
    <button v-if="state === 'failed' || state === 'unknown'" type="button" class="link" @click="emit('retry')">Try again</button>
    <Choices v-else-if="state !== 'plain'" v-model="chosen" label="Style" :options="[...CHOICES]" />
    <a v-if="turnedOff && account?.id" class="link" :href="gb(`/members/settings/navoptions/${account.id}`)">You turned these off on GameBanana</a>
    <a v-else-if="state !== 'unknown'" class="link" :href="href">{{ theirs }}</a>
  </div>
</template>
