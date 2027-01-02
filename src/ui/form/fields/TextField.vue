<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue';
import { account } from '../../account';
import TextPad from '../../editor/TextPad.vue';
import Icon from '../../Icon.vue';
import { STARTS } from '../parts';
import { useForm } from '../useForm';
import type { LongText } from '../usePictures';
import { useHelp } from './useHelp';

/** A long text. */
const props = defineProps<{ of: LongText; label: string }>();
const { values, pictures } = useForm();
const help = useHelp();
const starts = computed(() => (props.of === 'body' || props.of === 'install' ? STARTS[props.of] : []));
const mayPicture = account.value?.prefs.unlocks.includes('post_images') ?? false;

const pad = useTemplateRef('pad');
let hide = () => {};
onMounted(() => (hide = pictures.show(props.of, pad.value!)));
onBeforeUnmount(() => hide());

const state = pictures.states[props.of];
const upload = (files: File[]) => void pictures.add(props.of, files);
function choose(event: Event): void {
  const input = event.target as HTMLInputElement;
  upload([...(input.files ?? [])]);
  input.value = '';
}
</script>

<template>
  <TextPad ref="pad" :class="{ 'add-tall': of === 'body' }" v-model="values[of]" :label="label" :aria="help" start="" exact :onPictures="mayPicture ? upload : undefined">
    <div v-if="starts.length" class="upd-chips add-starts">
      <span class="muted">Start with</span>
      <button v-for="[name, html] in starts" :key="name" type="button" @click="pad!.append(html)"><Icon name="plus" />{{ name }}</button>
    </div>
  </TextPad>
  <div v-if="mayPicture" class="pictures">
    <label class="btn"><Icon name="image" />Add pictures<input type="file" accept="image/*" multiple @change="choose" /></label>
    <small v-if="state.busy" role="status">Uploading {{ state.busy }}…</small>
  </div>
  <p v-for="(why, i) in state.refused" :key="i" role="alert" class="bad">{{ why }}</p>
</template>
