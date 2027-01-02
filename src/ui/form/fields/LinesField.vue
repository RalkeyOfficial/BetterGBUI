<script setup lang="ts">
import { computed, nextTick, useTemplateRef } from 'vue';
import { isFirst } from '../../firstClick';
import Icon from '../../Icon.vue';
import { useForm } from '../useForm';
import { useLinks } from './useLinks';

/** A list of links, each with a name when `name` is there. */
const props = defineProps<{ of: 'media' | 'alt'; link: string; name?: string }>();
const { values } = useForm();
interface Line { url: string; name: string }

const lines = computed((): Line[] => (props.of === 'alt' ? values.value.alt : values.value.media.map((url) => ({ url, name: '' }))));
/** There is always one to type in. It only becomes part of the post once something stands in it. */
const rows = computed(() => (lines.value.length ? lines.value : [{ url: '', name: '' }]));
function write(list: Line[]): void {
  if (props.of === 'alt') values.value.alt = list;
  else values.value.media = list.map(({ url }) => url);
}
const change = (at: number, more: Partial<Line>) => write(rows.value.map((one, i) => (i === at ? { ...one, ...more } : one)));
const typed = (event: Event) => (event.target as HTMLInputElement).value;

const { link: field, idOf, wrong } = useLinks();
/** They have no id of their own, and adding or taking one out takes the focus out of all of them. */
const urls = computed(() => rows.value.map((one, i) => ({
  id: String(i),
  get url() { return one.url; },
  set url(url: string) { change(i, { url }); },
})));

const list = useTemplateRef('list');
const more = useTemplateRef('more');
async function add(): Promise<void> {
  write([...rows.value, { url: '', name: '' }]);
  await nextTick();
  list.value!.querySelector<HTMLElement>('li:last-child input')!.focus();
}
async function takeOut(at: number): Promise<void> {
  write(rows.value.filter((_, i) => i !== at));
  await nextTick();
  more.value!.focus();
}
</script>

<template>
  <ul ref="list" class="add-lines" :class="{ 'add-pairs': name }">
    <li v-for="(one, i) in rows" :key="i" :data-start="wrong(urls[i]!) || (one.name.trim() && !one.url.trim()) ? '' : undefined">
      <input v-bind="field(urls[i]!)" :placeholder="link" :aria-label="`${link} ${i + 1}`" />
      <input v-if="name" type="text" :value="one.name" :placeholder="name" :aria-label="`${name} ${i + 1}`" @input="change(i, { name: typed($event) })" />
      <button v-if="lines.length" type="button" class="add-act" :aria-label="`Remove ${one.url || `${link} ${i + 1}`}`" title="Remove" @click="isFirst($event) && takeOut(i)"><Icon name="x" /></button>
      <p v-if="wrong(urls[i]!)" :id="idOf(urls[i]!)" role="alert" class="bad add-stray">{{ wrong(urls[i]!) }}</p>
    </li>
  </ul>
  <button ref="more" type="button" class="btn add-more" @click="add"><Icon name="plus" />Another one</button>
</template>
