<script setup lang="ts">
import type { QueryKey } from '@tanstack/vue-query';
import type { Editor } from '@tiptap/core';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, triggerRef, useTemplateRef, watch } from 'vue';
import { ApiError } from '../../api/client';
import { type Picture, type Said, uploadPicture } from '../../api/writing';
import { account } from '../account';
import Choices from '../browse/Choices.vue';
import { full } from '../format';
import Icon from '../Icon.vue';
import ConfirmButton from '../post/ConfirmButton.vue';
import RichText from '../post/RichText.vue';
import { useAct } from '../post/useAct';
import { createEditor, htmlOf, type MentionMenu, setHtml } from './createEditor';
import { readDraft, sending, writeDraft } from './draft';
import './editor.css';
import MentionList from './MentionList.vue';
import ToolPanel from './ToolPanel.vue';
import { keysHere, type Panel, type Tool, toolGroups } from './tools';

const props = defineProps<{
  /** Where the draft belongs. */
  place: string;
  label: string;
  send: string;
  /** What is there already, when it is changed. */
  start?: Said;
  /** HTML. What the author asks people to read first. */
  asks?: string;
  asker?: string;
  act: (said: Said) => Promise<void>;
  /** What else shows what is written. */
  changes?: () => QueryKey[];
}>();
const emit = defineEmits<{ close: [] }>();

const unlocks = account.value?.prefs.unlocks ?? [];
const styles = unlocks.includes('inline_styles');
const mayPicture = unlocks.includes('post_images');
const groups = toolGroups(styles);
const tools = groups.flat();

const field = useTemplateRef('field');
const mentions = useTemplateRef('mentions');
const bar = useTemplateRef('bar');
/** Told about by hand, because the editor changes inside. */
const editor = shallowRef<Editor | null>(null);
const mode = ref<'write' | 'source'>('write');
const panel = ref<Panel | null>(null);
const menu = shallowRef<MentionMenu | null>(null);
const text = ref('');
const pictures = ref<Picture[]>([]);
const uploads = ref(0);
const refused = ref('');
let first = '';
let closed = false;

const changed = computed(() => text.value !== first || pictures.value.map((p) => p.file).join() !== (props.start?.pictures ?? []).map((p) => p.file).join());
const empty = computed(() => !text.value.trim() && !pictures.value.length);

function keep(): void {
  if (!closed) writeDraft(props.place, changed.value ? { text: text.value, pictures: pictures.value } : null);
}

function onState(): void {
  if (!editor.value) return;
  triggerRef(editor);
  if (mode.value === 'source') return;
  const now = htmlOf(editor.value);
  if (now === text.value) return;
  text.value = now;
  keep();
}

onMounted(() => {
  const draft = readDraft(props.place);
  const made = createEditor(field.value!, props.start?.text ?? '', {
    label: props.label,
    styles,
    onState,
    onLink: () => {
      fromText = true;
      toggle('link');
    },
    onPictures: mayPicture ? upload : null,
    onMention: (now) => (menu.value = now),
    onMentionKey: (event) => mentions.value?.onKey(event) ?? false,
  });
  // The editor writes some things in its own way, which is not a change someone made.
  first = htmlOf(made);
  if (draft) setHtml(made, draft.text);
  text.value = htmlOf(made);
  pictures.value = draft?.pictures ?? props.start?.pictures ?? [];
  editor.value = made;
  made.commands.setTextSelection(made.state.doc.content.size);
  // At once, or the first letters of a quick typist are lost.
  made.view.focus();
  if (locked.value) made.setEditable(false);
});
onBeforeUnmount(() => editor.value?.destroy());

/** The cursor stays in the text while someone chooses a name. */
function announce(id: string): void {
  if (id) editor.value?.view.dom.setAttribute('aria-activedescendant', id);
  else editor.value?.view.dom.removeAttribute('aria-activedescendant');
}

const toggle = (to: Panel) => (panel.value = panel.value === to ? null : to);
/** Whether the open panel was asked for with a key in the text. */
let fromText = false;
function leavePanel(): void {
  panel.value = null;
  if (fromText) editor.value?.view.focus();
  else bar.value?.querySelectorAll('button')[stop.value]?.focus();
}
function use(tool: Tool): void {
  fromText = false;
  stop.value = tools.indexOf(tool);
  if (tool.panel) return void toggle(tool.panel);
  panel.value = null;
  tool.run?.(editor.value!);
}

/** The bar is one stop for the Tab key. The arrows go along its buttons. */
const stop = ref(0);
function onArrow(event: KeyboardEvent): void {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
  if (!step) return;
  event.preventDefault();
  stop.value = (stop.value + step + tools.length) % tools.length;
  nextTick(() => bar.value?.querySelectorAll('button')[stop.value]?.focus());
}

/** What was typed as source goes through the editor, so it is sent as it looks. Only reading it changes nothing. */
function readSource(): void {
  if (text.value === htmlOf(editor.value!)) return;
  setHtml(editor.value!, text.value);
  text.value = htmlOf(editor.value!);
  keep();
}
const chosenMode = computed({
  get: () => mode.value,
  set: (to) => {
    if (to === mode.value) return;
    panel.value = null;
    if (to === 'write') readSource();
    mode.value = to;
  },
});

async function upload(files: File[]): Promise<void> {
  refused.value = '';
  await Promise.all(
    files.map(async (file) => {
      uploads.value++;
      try {
        const picture = await uploadPicture(file);
        pictures.value = [...pictures.value, picture];
        keep();
      } catch (error) {
        refused.value = `${file.name} was not added. ${(error instanceof ApiError && error.reason) || 'Try again in a moment.'}`;
      } finally {
        uploads.value--;
      }
    }),
  );
}
function choose(event: Event): void {
  const input = event.target as HTMLInputElement;
  upload([...(input.files ?? [])]);
  input.value = '';
}
function drop(picture: Picture): void {
  pictures.value = pictures.value.filter((p) => p !== picture);
  keep();
}

const { busy, failed, run } = useAct(async () => {
  if (mode.value === 'source') readSource();
  sending.add(props.place);
  try {
    await props.act({ text: text.value, pictures: pictures.value });
    writeDraft(props.place, null);
  } finally {
    sending.delete(props.place);
  }
}, () => props.changes?.() ?? []);
/** Also when an earlier editor for the same text sent it. */
const locked = computed(() => busy.value || sending.has(props.place));
watch(locked, (now) => {
  editor.value?.setEditable(!now);
  if (!now && !readDraft(props.place) && !failed.value) close();
});
async function sendIt(): Promise<void> {
  if (await run()) close();
}
function close(): void {
  if (closed) return;
  closed = true;
  writeDraft(props.place, null);
  emit('close');
}
</script>

<template>
  <div class="write">
    <div class="write-head">
      <h3>{{ label }}</h3>
      <Choices v-model="chosenMode" label="How to write" :options="[{ value: 'write', name: 'Write' }, { value: 'source', name: 'Source' }]" />
    </div>
    <div v-if="asks" class="asks"><p class="muted">{{ asker }} asks you to read this first</p><RichText :html="asks" /></div>
    <div class="pad">
      <div v-show="mode === 'write'">
        <div ref="bar" class="format-bar" role="toolbar" aria-label="Format" @keydown="onArrow">
          <span v-for="(group, g) in groups" :key="g">
            <button
              v-for="tool in group"
              :key="tool.name"
              type="button"
              :aria-label="tool.name"
              :title="tool.keys ? `${tool.name} (${keysHere(tool.keys)})` : tool.name"
              :aria-pressed="tool.on ? editor !== null && tool.on(editor) : undefined"
              :aria-expanded="tool.panel ? panel === tool.panel : undefined"
              :tabindex="tools.indexOf(tool) === stop ? 0 : -1"
              @focus="stop = tools.indexOf(tool)"
              @mousedown.prevent
              @click="use(tool)"
            ><Icon :name="tool.icon" /></button>
          </span>
        </div>
        <ToolPanel v-if="panel && editor" :key="panel" :panel="panel" :editor="editor" :tools="tools" :styles="styles" @done="panel = null" @keydown.escape="leavePanel" />
        <div ref="field" />
        <MentionList v-if="menu" ref="mentions" :menu="menu" @at="announce" />
      </div>
      <textarea v-if="mode === 'source'" v-model="text" aria-label="Source" spellcheck="false" rows="8" :readonly="locked" @input="keep" />
    </div>
    <div v-if="mayPicture" class="pictures">
      <span v-for="picture in pictures" :key="picture.file"><img :src="picture.url" alt="Picture to go with this" /><button type="button" aria-label="Remove picture" :disabled="locked" @click="drop(picture)"><Icon name="x" /></button></span>
      <label class="btn"><Icon name="image" />Add pictures<input type="file" accept="image/*" multiple :disabled="locked" @change="choose" /></label>
      <small v-if="uploads" role="status">Uploading {{ uploads }}…</small>
    </div>
    <p v-if="refused || failed" role="alert" class="bad">{{ refused || failed }}</p>
    <div class="vote-acts">
      <button type="button" class="btn main" :disabled="locked || uploads > 0 || empty" @click="sendIt">{{ send }}</button>
      <ConfirmButton v-if="changed" class="btn" sure="Throw this text away?" @yes="close">Discard</ConfirmButton>
      <button v-else type="button" class="btn" @click="close">Cancel</button>
      <small v-if="locked" role="status">Your text is on its way…</small>
      <small v-else>{{ full(text.length) }} {{ text.length === 1 ? 'character' : 'characters' }} including markup</small>
    </div>
  </div>
</template>
