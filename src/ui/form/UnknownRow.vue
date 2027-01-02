<script setup lang="ts">
import { computed, ref } from 'vue';
import type { FormPart } from '../../form/copy';
import { refusal } from '../../form/write';
import FoldRow from '../posting/FoldRow.vue';
import ChoiceField from './fields/ChoiceField.vue';
import LineField from './fields/LineField.vue';
import PickField from './fields/PickField.vue';
import { useForm } from './useForm';

/** An optional part of GameBanana's form that we do not know, with its own words. */
const props = defineProps<{ part: FormPart; /** Only GameBanana's form can fill it in. */ original?: string }>();
const { values, copy, said } = useForm();
const open = ref(false);

const field = computed(() => props.part.fields[0]);
const kind = computed(() => (field.value?.kind === 'text' ? LineField : field.value?.kind === 'select' ? PickField : ChoiceField));
const chosen = computed(() => values.value.plain[props.part.id]);
const shown = computed(() => {
  const value = chosen.value ?? field.value?.value ?? '';
  return field.value?.options.find(([one]) => one === value)?.[1] ?? value;
});
const messages = computed(() => [said.value[props.part.id], copy.value && refusal(copy.value, values.value, props.part.id)].filter(Boolean));
</script>

<template>
  <FoldRow v-model:open="open" :title="part.title || part.id" :about="part.about" :value="original ? 'As GameBanana has it' : shown" :quiet="!chosen">
    <p v-for="message in messages" :key="message!" role="alert" class="bad add-said">{{ message }}</p>
    <p v-if="original">You can only change this on <a class="link" target="_blank" :href="original">GameBanana's own form</a>.</p>
    <component :is="kind" v-else :id="part.id" :label="part.title || part.id" />
  </FoldRow>
</template>
