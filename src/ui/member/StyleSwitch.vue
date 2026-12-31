<script setup lang="ts">
import { computed } from 'vue';
import type { StyleState } from '../../style/worn';
import { gb, original } from '../../origin';
import { account } from '../account';
import Choices from '../browse/Choices.vue';
import Icon from '../Icon.vue';

const props = defineProps<{ id: number; name: string; state: StyleState }>();
const emit = defineEmits<{ choose: [on: boolean]; retry: [] }>();

const CHOICES = [{ value: 'on', name: 'On' }, { value: 'off', name: 'Off' }] as const;
const chosen = computed({
  get: () => (props.state === 'off' ? 'off' : 'on'),
  set: (value) => emit('choose', value === 'on'),
});
const mine = computed(() => account.value?.id === props.id);
const whose = computed(() => (mine.value ? 'Your own style' : `${props.name}'s own style`));
/** GameBanana leaves the style out for them too. */
const turnedOff = computed(() => account.value?.prefs.memberStyles === false);
</script>

<template>
  <div v-if="state !== 'none'" class="looks">
    <Icon name="paintbrush" />
    <span v-if="state === 'unknown'">Could not find out whether {{ mine ? 'you have' : `${name} has` }} a style.</span>
    <span v-else>{{ whose }}<template v-if="state === 'failed'"> could not be copied.</template></span>
    <button v-if="state === 'failed' || state === 'unknown'" type="button" class="link" @click="emit('retry')">Try again</button>
    <Choices v-else-if="state !== 'plain'" v-model="chosen" label="Style" :options="[...CHOICES]" />
    <a v-if="turnedOff && account?.id" class="link" :href="gb(`/members/settings/navoptions/${account.id}`)">You turned these off on GameBanana</a>
    <a v-else-if="state !== 'unknown'" class="link" :href="original(`/members/${id}`)">See it as {{ mine ? 'you' : 'they' }} made it</a>
  </div>
</template>
