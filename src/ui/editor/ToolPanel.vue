<script setup lang="ts">
import type { Editor } from '@tiptap/core';
import { onMounted, ref, useTemplateRef } from 'vue';
import { COLORS } from '../safeHtml';
import { EMOJI } from './emoji';
import { keysHere, MORE_KEYS, type Panel, type Tool } from './tools';

const props = defineProps<{ panel: Panel; editor: Editor; tools: Tool[]; styles: boolean }>();
const emit = defineEmits<{ done: [] }>();

const ASKS: Partial<Record<Panel, { label: string; hint: string; wrong: string }>> = {
  link: { label: 'Address', hint: 'https://', wrong: 'That is not the address of a page.' },
  image: { label: 'Address of the picture', hint: 'https://', wrong: 'That is not the address of a picture.' },
  video: { label: 'Address on YouTube', hint: 'https://www.youtube.com/watch?v=', wrong: 'That is not the address of a YouTube video.' },
};
const ask = ASKS[props.panel];
const linked = props.panel === 'link' && props.editor.isActive('link');
const address = ref(linked ? String(props.editor.getAttributes('link').href) : '');
const wrong = ref(false);
const field = useTemplateRef('field');
onMounted(() => field.value?.focus());

function webAddress(): string {
  const given = address.value.trim();
  const url = /^[a-z][a-z\d+.-]*:|^\//i.test(given) ? given : `https://${given}`;
  return given && URL.canParse(url, 'https://gamebanana.com') && /^(https?:|\/)/i.test(url) ? url : '';
}

function add(): void {
  const url = webAddress();
  const video = { src: url, width: 320, height: 240 };
  wrong.value = !url || (props.panel === 'video' && !props.editor.can().setYoutubeVideo(video));
  // The editor takes the cursor as soon as it is told anything.
  if (wrong.value) return;
  const chain = props.editor.chain().focus();
  if (props.panel === 'image') chain.setImage({ src: url }).run();
  else if (props.panel === 'video') chain.setYoutubeVideo(video).run();
  else if (linked || !props.editor.state.selection.empty) chain.extendMarkRange('link').setLink({ href: url }).run();
  else chain.insertContent({ type: 'text', text: address.value.trim(), marks: [{ type: 'link', attrs: { href: url } }] }).run();
  emit('done');
}

function unlink(): void {
  props.editor.chain().focus().extendMarkRange('link').unsetLink().run();
  emit('done');
}

function color(name: string): void {
  const chain = props.editor.chain().focus();
  if (name) chain.setSpanClass(name).run();
  else (props.styles ? chain.unsetSpanClass().unsetColor() : chain.unsetSpanClass()).run();
  emit('done');
}

const valueOf = (event: Event) => (event.target as HTMLInputElement).value;
function free(event: Event): void {
  props.editor.chain().focus().setColor(valueOf(event)).run();
  emit('done');
}
function highlight(value: string | null): void {
  const chain = props.editor.chain().focus();
  (value ? chain.setHighlight({ color: value }) : chain.unsetHighlight()).run();
  emit('done');
}
</script>

<template>
  <div class="tool-panel">
    <form v-if="ask" @submit.prevent="add">
      <label>{{ ask.label }}<input ref="field" v-model="address" type="text" inputmode="url" :placeholder="ask.hint" /></label>
      <button type="submit" class="btn">{{ linked ? 'Change' : 'Add' }}</button>
      <button v-if="linked" type="button" class="btn" @click="unlink">Remove link</button>
      <p v-if="wrong" role="alert" class="bad">{{ ask.wrong }}</p>
    </form>
    <template v-else-if="panel === 'emoji'">
      <div v-for="[name, all] in EMOJI" :key="name" role="group" :aria-label="name">
        <p class="muted">{{ name }}</p>
        <p class="emoji"><button v-for="one in all" :key="one" type="button" @mousedown.prevent @click="editor.chain().focus().insertContent(one).run()">{{ one }}</button></p>
      </div>
    </template>
    <p v-else-if="panel === 'color'" class="colors prose">
      <button v-for="name in COLORS" :key="name" type="button" :class="`${name}Color`" @mousedown.prevent @click="color(`${name}Color`)">{{ name }}</button>
      <button type="button" @mousedown.prevent @click="color('')">Normal</button>
      <label v-if="styles">Any colour <input type="color" value="#f7ce3e" @change="free" /></label>
    </p>
    <p v-else-if="panel === 'highlight'" class="colors">
      <label>Colour behind the text <input type="color" value="#f7ce3e" @change="highlight(valueOf($event))" /></label>
      <button type="button" @mousedown.prevent @click="highlight(null)">None</button>
    </p>
    <ul v-else class="key-list">
      <li v-for="tool in tools.filter((t) => t.keys)" :key="tool.name">{{ tool.name }}<kbd>{{ keysHere(tool.keys!) }}</kbd></li>
      <li v-for="[name, keys] in MORE_KEYS" :key="name">{{ name }}<kbd>{{ keysHere(keys) }}</kbd></li>
    </ul>
  </div>
</template>
