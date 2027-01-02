<script setup lang="ts">
import { nextTick, ref, useTemplateRef } from 'vue';
import { type Change, CHANGES } from '../../api/logs';
import { isFirst } from '../firstClick';
import Icon from '../Icon.vue';
import { readLines } from './suggest';

/** What changed, one line for each. */
const lines = defineModel<Change[]>({ required: true });
/** A pasted list that was not added yet. */
const pasted = defineModel<string>('pasted', { default: '' });
defineExpose({ begin, finish });

const EXAMPLES: Record<string, string> = {
  Addition: 'For example: A small size',
  Bugfix: 'For example: Numbers no longer disappear',
  Removal: 'For example: The old large size',
  Improvement: 'For example: Sharper at 4K',
};
/** GameBanana also has changes with a kind that is no word, such as a dash. */
const known = (kind: string) => !/\w/.test(kind) || (CHANGES as readonly string[]).includes(kind);

const box = useTemplateRef('box');
const fields = useTemplateRef('fields');
const paste = useTemplateRef('paste');
const pasting = ref(pasted.value !== '');

async function toLine(at: number, part = '[type=text]'): Promise<void> {
  await nextTick();
  const line = fields.value?.[at];
  (line?.querySelector<HTMLElement>(part) ?? line?.querySelector('input') ?? box.value!.querySelector<HTMLElement>('.upd-chips button'))!.focus();
}
function set(at: number, patch: Partial<Change>): void {
  lines.value = lines.value.map((line, i) => (i === at ? { ...line, ...patch } : line));
}
function add(kind: string, at = lines.value.length): void {
  lines.value = lines.value.toSpliced(at, 0, { kind, text: '' });
  toLine(at);
}
/** Something to type in, when there is no line yet. */
function begin(): void {
  if (!lines.value.length) add('');
}
function onEnter(event: KeyboardEvent, at: number): void {
  const { kind, text } = lines.value[at]!;
  // Enter can also end a word in Japanese or Chinese.
  if (!event.isComposing && text.trim()) add(kind, at + 1);
}
function moveUp(at: number): void {
  lines.value = lines.value.toSpliced(at, 1).toSpliced(at - 1, 0, lines.value[at]!);
  toLine(at - 1, '[aria-label="Move up"]');
}
function remove(at: number): void {
  const left = lines.value.toSpliced(at, 1);
  lines.value = left;
  toLine(Math.min(at, left.length - 1));
}

async function togglePaste(): Promise<void> {
  // What is in it stays in sight.
  pasting.value = pasted.value !== '' || !pasting.value;
  await nextTick();
  paste.value?.focus();
}
/** Takes over the pasted list. */
function finish(): void {
  if (pasted.value) lines.value = [...lines.value, ...readLines(pasted.value)];
  pasted.value = '';
  pasting.value = false;
}
function addPasted(): void {
  finish();
  toLine(-1);
}
</script>

<template>
  <div ref="box">
    <ul v-if="lines.length" class="upd-lines">
      <li v-for="(line, i) in lines" ref="fields" :key="i">
        <select aria-label="Kind of change" :value="line.kind" @change="set(i, { kind: ($event.target as HTMLSelectElement).value })">
          <option :value="/\w/.test(line.kind) ? '' : line.kind">Change</option>
          <option v-if="!known(line.kind)">{{ line.kind }}</option>
          <option v-for="kind in CHANGES" :key="kind">{{ kind }}</option>
        </select>
        <input type="text" aria-label="What changed" :placeholder="EXAMPLES[line.kind] ?? 'What is different?'" :value="line.text" @input="set(i, { text: ($event.target as HTMLInputElement).value })" @keydown.enter.prevent="onEnter($event, i)" />
        <span>
          <button v-if="i" type="button" aria-label="Move up" title="Move up" @click="moveUp(i)"><Icon name="arrow-up" /></button>
          <button type="button" aria-label="Remove" title="Remove" @click="isFirst($event) && remove(i)"><Icon name="x" /></button>
        </span>
      </li>
    </ul>
    <div class="upd-chips">
      <span v-if="!lines.length" class="muted">Add</span>
      <button v-for="kind in CHANGES.slice(0, 4)" :key="kind" type="button" @click="add(kind)"><Icon name="plus" />{{ kind }}</button>
      <button type="button" @click="add('')"><Icon name="plus" />Something else</button>
      <button type="button" class="link" :aria-expanded="pasting" @click="togglePaste">Paste a list</button>
    </div>
    <div v-if="pasting" class="upd-paste">
      <textarea ref="paste" v-model="pasted" rows="4" aria-label="One change on each line" placeholder="A small size, Addition&#10;Numbers no longer disappear, Bugfix" />
      <p class="muted">One per line. After a comma you can say what kind of change it is.</p>
      <button type="button" class="btn" :disabled="!pasted.trim()" @click="addPasted">Add them</button>
    </div>
  </div>
</template>
