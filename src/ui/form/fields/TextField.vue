<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue';
import { ApiError } from '../../../api/client';
import { uploadPicture } from '../../../api/writing';
import { account } from '../../account';
import TextPad from '../../editor/TextPad.vue';
import Icon from '../../Icon.vue';
import { STARTS } from '../parts';
import { useForm } from '../useForm';

/** A long text. */
const props = defineProps<{ of: 'body' | 'notes' | 'install' | 'asks'; label: string }>();
const { values } = useForm();
const starts = computed(() => (props.of === 'body' || props.of === 'install' ? STARTS[props.of] : []));
const mayPicture = account.value?.prefs.unlocks.includes('post_images') ?? false;

const pad = useTemplateRef('pad');
const uploads = ref(0);
const refused = ref('');
async function upload(files: File[]): Promise<void> {
  refused.value = '';
  uploads.value += files.length;
  // One after the other, so they stand in the order they were chosen.
  for (const file of files) {
    try {
      const { url } = await uploadPicture(file);
      if (pad.value) pad.value.putPicture(url);
      // Someone went to another step meanwhile.
      else values.value[props.of] += Object.assign(document.createElement('img'), { src: url }).outerHTML;
    } catch (error) {
      refused.value = `${file.name} was not added. ${(error instanceof ApiError && error.reason) || 'Try again in a moment.'}`;
    } finally {
      uploads.value--;
    }
  }
}
function choose(event: Event): void {
  const input = event.target as HTMLInputElement;
  void upload([...(input.files ?? [])]);
  input.value = '';
}
</script>

<template>
  <TextPad ref="pad" :class="{ 'add-tall': of === 'body' }" v-model="values[of]" :label="label" start="" exact :onPictures="mayPicture ? upload : undefined">
    <div v-if="starts.length" class="upd-chips add-starts">
      <span class="muted">Start with</span>
      <button v-for="[name, html] in starts" :key="name" type="button" @click="pad!.append(html)"><Icon name="plus" />{{ name }}</button>
    </div>
  </TextPad>
  <div v-if="mayPicture" class="pictures">
    <label class="btn"><Icon name="image" />Add pictures<input type="file" accept="image/*" multiple @change="choose" /></label>
    <small v-if="uploads" role="status">Uploading {{ uploads }}…</small>
  </div>
  <p v-if="refused" role="alert" class="bad">{{ refused }}</p>
</template>
