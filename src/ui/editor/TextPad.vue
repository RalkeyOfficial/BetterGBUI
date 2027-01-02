<script setup lang="ts">
import type { Editor } from '@tiptap/core';
import { Selection, TextSelection } from '@tiptap/pm/state';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, triggerRef, useTemplateRef, watch } from 'vue';
import { account } from '../account';
import Choices from '../browse/Choices.vue';
import Icon from '../Icon.vue';
import ConfirmButton from '../post/ConfirmButton.vue';
import { createEditor, htmlOf, type MentionMenu, setHtml } from './createEditor';
import './editor.css';
import { lostIn } from './lost';
import MentionList from './MentionList.vue';
import ToolPanel from './ToolPanel.vue';
import { keysHere, type Panel, type Tool, toolGroups } from './tools';

const props = defineProps<{
  label: string;
  /** HTML, as it was before anyone typed. */
  start: string;
  locked?: boolean;
  /** Takes pictures that are pasted or dropped. */
  onPictures?: (files: File[]) => void;
  /** Keeps what the editor does not know. */
  exact?: boolean;
  /** More for what someone types in, such as what describes it. */
  aria?: Record<`aria-${string}`, string | undefined>;
}>();
/** HTML. Exactly `start` as long as nothing changed. */
const model = defineModel<string>({ required: true });
defineExpose({ finish, append, putPicture, focus: () => editor.value?.view.focus() });

const styles = account.value?.prefs.unlocks.includes('inline_styles') ?? false;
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
/** What the editor would take out, which has to be agreed to first. */
const lost = ref<string[]>([]);
/** `start` as the editor writes it, when nothing is lost by that. */
let first: string | null = null;
/** Whether the text in the editor came from `start`, and not from a source or draft that someone changed. */
let fromStart = true;

/** The editor puts an empty line after some blocks, to type on. */
const bare = (html: string) => html.replace(/(<p><\/p>)+$/, '');
/** What is in the editor. It writes some things in its own way, which is not a change someone made. */
function written(): string {
  const now = htmlOf(editor.value!);
  return fromStart && bare(now) === first ? props.start : now;
}
/** Puts the model in the editor, and takes over how that writes it. */
function takeModel(): void {
  fromStart = model.value === props.start;
  setHtml(editor.value!, model.value);
  model.value = written();
}
function look(): boolean {
  lost.value = props.exact ? lostIn(model.value, styles) : [];
  return lost.value.length > 0;
}

function onState(): void {
  if (!editor.value) return;
  triggerRef(editor);
  if (mode.value === 'write') model.value = written();
}

onMounted(() => {
  const made = createEditor(field.value!, props.start, {
    label: props.label,
    styles,
    onState,
    onLink: () => {
      fromText = true;
      toggle('link');
    },
    onPictures: props.onPictures ?? null,
    onMention: (now) => (menu.value = now),
    onMentionKey: (event) => mentions.value?.onKey(event) ?? false,
  });
  if (!props.exact || !lostIn(props.start, styles).length) first = bare(htmlOf(made));
  editor.value = made;
  if (look()) mode.value = 'source';
  else if (model.value !== props.start) takeModel();
  made.commands.setTextSelection(made.state.doc.content.size);
  if (props.locked) made.setEditable(false);
  watch(() => props.aria, describe, { immediate: true });
});
onBeforeUnmount(() => editor.value?.destroy());
watch(() => props.locked, (now) => editor.value?.setEditable(!now));

/** Puts these attributes on what someone types in, and takes away those of before. */
function describe(now: typeof props.aria = {}, before: typeof props.aria = {}): void {
  const { dom } = editor.value!.view;
  for (const name of Object.keys({ ...before, ...now }) as (keyof typeof now)[]) {
    if (now[name]) dom.setAttribute(name, now[name]);
    else dom.removeAttribute(name);
  }
}

/** The cursor stays in the text while someone chooses a name. */
function announce(id: string): void {
  if (id) editor.value?.view.dom.setAttribute('aria-activedescendant', id);
  else editor.value?.view.dom.removeAttribute('aria-activedescendant');
}

const toggle = (to: Panel) => (panel.value = panel.value === to ? null : to);
/** Whether the open panel was asked for with a key in the text. */
let fromText = false;
/** The editor would keep this key from everything around it, such as the dialog it is in. */
function onEscape(event: KeyboardEvent): void {
  // The list of names closes by itself.
  if (menu.value || event.isComposing) return;
  event.stopPropagation();
  if (!panel.value) return;
  event.preventDefault();
  fromText ||= field.value!.contains(event.target as Node);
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
  if (model.value !== written()) takeModel();
}
const chosenMode = computed({
  get: () => mode.value,
  set: (to) => {
    if (to === mode.value || (to === 'write' && look())) return;
    panel.value = null;
    if (to === 'write') readSource();
    mode.value = to;
  },
});

/** The source can have changed since the note came. */
function lookAgain(): void {
  if (!look()) useEditor();
}
function useEditor(): void {
  lost.value = [];
  readSource();
  mode.value = 'write';
  nextTick(() => editor.value?.view.focus());
}

/** Puts this at the end, with the cursor at the first thing to fill in below its heading. */
function append(html: string): void {
  if (mode.value === 'source') return void (model.value += html);
  const made = editor.value!;
  const { doc } = made.state;
  // An empty line at the end is there to type on, and below a heading it belongs to that.
  const isBare = doc.lastChild?.type.name === 'paragraph' && doc.lastChild.content.size === 0 && doc.maybeChild(doc.childCount - 2)?.type.name !== 'heading';
  const at = doc.content.size - (isBare ? 2 : 0);
  // To the editor an empty line is a paragraph with nothing in it.
  const text = html.replaceAll('<li><br>', '<li><p></p>').replaceAll('<br>', '');
  made.chain().insertContentAt({ from: at, to: doc.content.size }, text).command(({ tr }) => {
    const heading = tr.doc.nodeAt(at);
    if (heading) tr.setSelection(TextSelection.near(tr.doc.resolve(at + heading.nodeSize))).scrollIntoView();
    return true;
  }).run();
  made.view.focus();
}
/** Puts a picture where the cursor is, or behind what is selected. */
function putPicture(src: string): void {
  if (mode.value === 'source') return void (model.value += Object.assign(document.createElement('img'), { src }).outerHTML);
  const made = editor.value!;
  const { selection } = made.state;
  // When all is selected, that ends below the last line.
  const at = selection.empty ? selection.to : Selection.near(selection.$to, -1).to;
  made.chain().insertContentAt(at, { type: 'image', attrs: { src } }).command(({ tr }) => {
    const before = selection.getBookmark().resolve(tr.doc);
    // With the picture in it, the next key would take that away.
    if (!selection.empty && before.to <= at) tr.setSelection(before);
    return true;
  }).run();
}

/** Takes over what was typed as source, and gives the text to send. */
function finish(): string {
  if (mode.value === 'source') {
    if (props.exact) return model.value;
    readSource();
  }
  return written();
}
</script>

<template>
  <div>
    <div class="write-head">
      <h3>{{ label }}</h3>
      <Choices v-model="chosenMode" label="How to write" :options="[{ value: 'write', name: 'Write' }, { value: 'source', name: 'Source' }]" />
    </div>
    <slot />
    <div v-if="lost.length" class="pad-note">
      <p role="status">Our editor does not know everything in this text: {{ lost.join(', ') }}. So you see its source, and GameBanana gets it exactly as it is here.</p>
      <ConfirmButton class="btn" :sure="`This takes out ${lost.join(', ')}. Go on?`" :disabled="locked" @click.capture="lookAgain" @yes="useEditor">Use the editor</ConfirmButton>
    </div>
    <div class="pad">
      <div v-show="mode === 'write'" @keydown.escape.capture="onEscape">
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
        <ToolPanel v-if="panel && editor" :key="panel" :panel="panel" :editor="editor" :tools="tools" :styles="styles" @done="panel = null" />
        <div ref="field" />
        <MentionList v-if="menu" ref="mentions" :menu="menu" @at="announce" />
      </div>
      <textarea v-if="mode === 'source'" v-model="model" v-bind="aria" class="pad-source" aria-label="Source" spellcheck="false" rows="8" :readonly="locked" />
    </div>
  </div>
</template>
