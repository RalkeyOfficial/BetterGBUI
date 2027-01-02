<script setup lang="ts">
import { computed, nextTick, useId, useTemplateRef } from 'vue';
import Icon from '../../Icon.vue';
import { useForm } from '../useForm';
import { useHelp } from './useHelp';
import { usePlain } from './usePlain';

/** One line of text. */
const props = defineProps<{
  label: string;
  /** Where it goes: a value of ours, or a part of GameBanana by its id. */
  of?: 'title' | 'subtitle' | 'version';
  id?: string;
  hint?: string;
  /** The most letters, until the form says it. */
  max?: number;
  big?: boolean;
  /** A text to fill in with a button, and what that says. */
  offer?: [text: string, name: string];
}>();
const GAMEBANANAS = { title: 'Name', subtitle: 'Description', version: 'Version' };

const { values, attached } = useForm();
const { field, value } = usePlain(() => props.id ?? GAMEBANANAS[props.of!]);
const text = computed({ get: () => (props.of ? values.value[props.of] : value.value), set: (to) => (props.of ? (values.value[props.of] = to) : (value.value = to)) });
const most = computed(() => field.value?.max || props.max || 0);
/** A version is never that long. */
const isShort = computed(() => most.value > 0 && most.value < 20);
const input = useTemplateRef('input');
const count = useId();
const help = useHelp();
const described = computed(() => [help.value['aria-describedby'], isShort.value || !most.value ? '' : count].filter(Boolean).join(' ') || undefined);

async function fillIn(): Promise<void> {
  text.value = props.offer![0];
  await nextTick();
  input.value!.focus();
}
</script>

<template>
  <div :class="{ 'upd-chips': isShort }">
    <input ref="input" v-model="text" type="text" :class="{ 'add-big': big }" :aria-label="label" v-bind="help" :aria-describedby="described" :placeholder="hint" :maxlength="most || undefined" />
    <button v-if="offer && !text" type="button" @click="fillIn">{{ offer[1] }}</button>
    <span v-if="of === 'version' && text && text === attached.guessed.value" class="add-guessed"><Icon name="check" />Taken from the name of your file</span>
    <p v-if="most && !isShort" :id="count" class="add-count">{{ text.length }} of {{ most }}</p>
  </div>
</template>
