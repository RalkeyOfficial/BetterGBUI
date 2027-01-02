<script setup lang="ts">
import { computed, useId } from 'vue';
import type { PostValues } from '../../../form/values';
import Icon from '../../Icon.vue';
import { useForm } from '../useForm';

/** Which mod managers can install it. */
const { values, copy } = useForm();
const now = computed(() => values.value.oneclick);
type Mode = PostValues['oneclick']['mode'];
const MODES: { value: Mode; title: string; about: string }[] = [
  { value: 'enable_all', title: 'All', about: 'Also managers that are added later.' },
  { value: 'disable_all', title: 'None', about: 'People download and install it themselves.' },
  { value: 'enable_specific', title: 'Only these', about: 'You choose.' },
];
const part = computed(() => copy.value?.parts.find(({ id }) => id === 'OCMMSupport'));
const optionsOf = (ending: string) => part.value?.fields.find(({ name }) => name === part.value!.name + ending)?.options ?? [];
const managers = computed(() => optionsOf('[managers][]'));
/** Some of them can only be chosen when GameBanana's form has a list of them. */
const modes = computed(() => MODES.filter(({ value }) => {
  const isOffered = !copy.value || optionsOf('[mode]').some(([one]) => one === value);
  return value === 'enable_specific' ? now.value.mode === value || (isOffered && managers.value.length > 0) : isOffered;
}));
const turn = (manager: string) => (now.value.managers = now.value.managers.includes(manager) ? now.value.managers.filter((one) => one !== manager) : [...now.value.managers, manager]);
const name = useId();
</script>

<template>
  <div class="add-choices" role="radiogroup" aria-label="1-Click Support">
    <label v-for="one in modes" :key="one.value"><input v-model="now.mode" type="radio" :name="name" :value="one.value" :aria-describedby="`${name}-${one.value}`" :aria-label="one.title" /><span><b>{{ one.title }}</b><small :id="`${name}-${one.value}`">{{ one.about }}</small></span></label>
  </div>
  <template v-if="now.mode === 'enable_specific' && managers.length">
    <div class="upd-chips add-managers" role="group" aria-label="Mod managers">
      <button v-for="[value, title] in managers" :key="value" type="button" :aria-pressed="now.managers.includes(value)" @click="turn(value)"><Icon v-if="now.managers.includes(value)" name="check" />{{ title }}</button>
    </div>
    <p v-if="!now.managers.length" class="muted add-none-yet">Choose at least one, otherwise nobody gets an install button.</p>
  </template>
</template>
