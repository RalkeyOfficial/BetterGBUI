<script setup lang="ts">
import { computed, nextTick, ref, useId, useTemplateRef } from 'vue';
import { addressOf } from '../../../form/address';
import Icon from '../../Icon.vue';
import { useForm } from '../useForm';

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

/** The one that is being typed in, which is not done yet. */
const writing = ref(-1);
const isWrong = (url: string, at: number) => at !== writing.value && url.trim() !== '' && !addressOf(url);
function type(at: number, url: string): void {
  writing.value = at;
  change(at, { url });
}
const wrong = useId();
const strangers = computed(() => rows.value.filter(({ url }, i) => isWrong(url, i)));
function leave(at: number): void {
  writing.value = -1;
  const { url } = rows.value[at]!;
  const address = addressOf(url);
  if (address && address !== url) change(at, { url: address });
}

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
    <li v-for="(one, i) in rows" :key="i">
      <input type="text" inputmode="url" :value="one.url" :placeholder="link" :aria-label="`${link} ${i + 1}`" :aria-invalid="isWrong(one.url, i) || undefined" :aria-describedby="isWrong(one.url, i) ? wrong : undefined" @input="type(i, typed($event))" @focus="writing = i" @blur="leave(i)" @keydown.enter="leave(i)" />
      <input v-if="name" type="text" :value="one.name" :placeholder="name" :aria-label="`${name} ${i + 1}`" @input="change(i, { name: typed($event) })" />
      <button v-if="lines.length" type="button" class="add-act" :aria-label="`Remove ${one.url || `${link} ${i + 1}`}`" title="Remove" @click="takeOut(i)"><Icon name="x" /></button>
    </li>
  </ul>
  <button ref="more" type="button" class="btn add-more" @click="add"><Icon name="plus" />Another one</button>
  <!-- Below the button, which would otherwise move away from who is clicking it. -->
  <p v-if="strangers.length" :id="wrong" role="alert" class="bad add-strangers">{{ strangers.map(({ url }) => url).join(', ') }} {{ strangers.length === 1 ? 'is not a web address' : 'are no web addresses' }}. It looks like https://example.com/something.</p>
</template>
