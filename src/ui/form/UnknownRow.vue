<script setup lang="ts">
import { computed, nextTick, onMounted, useId, useTemplateRef, watch } from 'vue';
import type { FormPart } from '../../form/copy';
import { refusal } from '../../form/write';
import ConfirmButton from '../post/ConfirmButton.vue';
import FoldRow from '../posting/FoldRow.vue';
import ChoiceField from './fields/ChoiceField.vue';
import LineField from './fields/LineField.vue';
import PickField from './fields/PickField.vue';
import { provideHelp } from './fields/useHelp';
import { useForm } from './useForm';

/** An optional part of GameBanana's form that we do not know, with its own words. */
const props = defineProps<{
  id: string;
  /** Not there when something was filled in for it, and it is gone from the form. */
  part?: FormPart;
  /** Only GameBanana's form can fill it in. */
  original?: string;
  /** As in `PartRow`. */
  whenGone: () => void;
}>();
const { values, copy, said, unfolded, target } = useForm();
const open = computed({ get: () => unfolded.has(props.id), set: (to) => void (to ? unfolded.add(props.id) : unfolded.delete(props.id)) });

const title = computed(() => props.part?.title || props.id);
const field = computed(() => props.part?.fields[0]);
const kind = computed(() => (field.value?.kind === 'text' ? LineField : field.value?.kind === 'select' ? PickField : ChoiceField));
const chosen = computed(() => values.value.plain[props.id]);
const shown = computed(() => {
  const value = chosen.value ?? field.value?.value ?? '';
  return field.value?.options.find(([one]) => one === value)?.[1] ?? value;
});
const why = computed(() => (copy.value ? refusal(copy.value, values.value, props.id) : ''));

const own = useId();
provideHelp(computed(() => ({ 'aria-describedby': [said.value[props.id] && `${own}-said`, why.value && `${own}-why`].filter(Boolean).join(' ') || undefined })));

const row = useTemplateRef('row');
const meet = () => target.value?.part === props.id && row.value?.focus();
onMounted(meet);
watch(target, meet, { flush: 'post' });
async function takeOut(): Promise<void> {
  delete values.value.plain[props.id];
  await nextTick();
  if (row.value) row.value.focus();
  else props.whenGone();
}
</script>

<template>
  <FoldRow ref="row" v-model:open="open" :title="title" :about="part?.about" :value="original && !chosen ? 'As GameBanana has it' : shown" :quiet="!chosen">
    <p v-if="said[props.id]" :id="`${own}-said`" role="alert" class="bad add-said">{{ said[props.id] }}</p>
    <div v-if="why" role="alert" class="bad add-said">
      <span :id="`${own}-why`">{{ why }}</span>
      <ConfirmButton class="link" sure="Really take it out?" @yes="takeOut">Take it out</ConfirmButton>
    </div>
    <p v-if="original">You can only change this on <a class="link" target="_blank" :href="original">GameBanana's own form</a>.</p>
    <component :is="kind" v-else-if="part" :id="part.id" :label="title" />
  </FoldRow>
</template>
