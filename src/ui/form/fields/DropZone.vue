<script setup lang="ts">
import { ref, useTemplateRef } from 'vue';
import Icon from '../../Icon.vue';
import type { Kind } from '../useFiles';
import { useForm } from '../useForm';
import { hasFiles } from '../useDrops';

/** Where files are chosen. Dropping works on the whole page, see `useDrops`, so here it only shows that this is a good place. */
const props = defineProps<{ kind: Kind; title: string; about: string }>();
const { attached } = useForm();
const input = useTemplateRef('input');
defineExpose({ focus: () => input.value!.focus() });
const isOver = ref(false);

function choose(event: Event): void {
  const field = event.target as HTMLInputElement;
  attached.choose(props.kind, [...(field.files ?? [])]);
  // So that the same one can be chosen once more.
  field.value = '';
}
</script>

<template>
  <label class="add-drop" :class="{ over: isOver }" @dragover="isOver = hasFiles($event)" @dragleave="isOver = false" @drop="isOver = false">
    <input ref="input" type="file" multiple class="sr" :accept="kind === 'picture' ? 'image/*' : undefined" @change="choose" />
    <Icon name="upload" />
    <span><b>{{ title }}</b><small>{{ about }}</small></span>
  </label>
  <p v-for="why in attached.refused[kind]" :key="why" role="alert" class="bad add-refused">{{ why }}</p>
  <p v-if="attached.unkept(kind).length" role="status" class="add-tip"><Icon name="info" /><span>There is no room in this browser to keep {{ attached.unkept(kind).join(', ') }} with your post. {{ attached.unkept(kind).length === 1 ? 'It goes' : 'They go' }} along when you post, but when you close this page first you have to choose {{ attached.unkept(kind).length === 1 ? 'it' : 'them' }} again.</span></p>
</template>
