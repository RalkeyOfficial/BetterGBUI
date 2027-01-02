<script setup lang="ts">
import { computed, nextTick, reactive, ref, useId, useTemplateRef } from 'vue';
import { isFirst } from '../../firstClick';
import Icon from '../../Icon.vue';
import { tagOf } from '../tags';
import { useForm } from '../useForm';
import { useAfterPress } from './useAfterPress';
import { quoted, useLibrary } from './useLibrary';

/** Words people can find it by. */
const { values } = useForm();
const { data, failed, retry, strangers } = useLibrary(() => true);
const isThere = (tag: string) => values.value.tags.some((one) => one.toLowerCase() === tag.toLowerCase());

/** More than this only shows when someone asks for it. */
const MOST = 12;
const whole = reactive(new Set<string>());
const groups = computed(() => (data.value ?? []).flatMap(([name, tags]) => {
  const free = tags.filter((tag) => !isThere(tag));
  const shown = whole.has(name) || free.length <= MOST ? free : free.slice(0, MOST);
  return free.length ? [{ name, shown, more: free.length - shown.length }] : [];
}));

const box = useTemplateRef('box');
const input = useTemplateRef('input');
/** The focus goes to what comes in its place, or else to the field. */
async function nextIn(from: HTMLElement | null, at: number): Promise<void> {
  await nextTick();
  const all = from?.isConnected ? from.querySelectorAll('button') : [];
  (all[Math.min(at, all.length - 1)] ?? input.value!).focus();
}
function add(tag: string, at: number, event: Event): void {
  const group = (event.currentTarget as HTMLElement).parentElement;
  // What was typed before this comes first.
  addOwn();
  if (!isThere(tag)) values.value.tags.push(tag);
  values.value.library = [...values.value.library.filter((one) => one !== tag), tag];
  void nextIn(group, at);
}
function takeOut(tags: string[]): void {
  values.value.tags = values.value.tags.filter((one) => !tags.includes(one));
  values.value.library = values.value.library.filter((one) => !tags.includes(one));
}
function remove(tag: string, at: number): void {
  takeOut([tag]);
  void nextIn(box.value, at);
}
function removeStrangers(): void {
  takeOut(strangers.value);
  void nextIn(null, 0);
}

const own = computed(() => tagOf(values.value.typedTag));
const id = useId();
/** The one that was there already. */
const twice = ref('');
/** One that is too long stays, to be made shorter. */
function addOwn(): void {
  const { tag, why } = own.value;
  if (why) return;
  values.value.typedTag = '';
  if (!tag) return;
  if (isThere(tag)) twice.value = tag;
  else values.value.tags.push(tag);
}
const addSoon = useAfterPress(addOwn);
/** When the window loses the focus, the tag is not done yet. */
const leave = () => document.hasFocus() && addSoon();
</script>

<template>
  <div v-if="values.tags.length" ref="box" class="upd-chips add-chosen-tags" role="group" aria-label="Your tags">
    <button v-for="(tag, i) in values.tags" :key="tag" type="button" aria-pressed="true" :aria-label="`Remove ${tag}`" @click="isFirst($event) && remove(tag, i)">{{ tag }}<Icon name="x" /></button>
  </div>
  <p v-if="strangers.length" role="status" class="add-tip"><Icon name="lightbulb" /><span>{{ quoted(strangers) }} {{ strangers.length === 1 ? 'belongs to another category, but is' : 'belong to another category, but are' }} still on your post. <button type="button" class="link" @click="removeStrangers">{{ strangers.length === 1 ? 'Take it out' : 'Take them out' }}</button></span></p>
  <form class="add-own-tag" @submit.prevent="addOwn">
    <input ref="input" v-model="values.typedTag" type="text" autocomplete="off" placeholder="Your own tag" aria-label="Your own tag" :aria-invalid="own.why !== '' || undefined" :aria-describedby="own.why ? id : undefined" @input="twice = ''" @blur="leave" />
    <!-- The field keeps the focus, for the next one. -->
    <button class="btn" @mousedown.prevent><Icon name="plus" />Add</button>
  </form>
  <p v-if="own.why" :id="id" role="status" class="bad">{{ own.why }}</p>
  <p v-else-if="twice" role="status" class="muted">"{{ twice }}" is there already.</p>
  <p v-if="failed" role="status" class="muted add-group-of">The tags to choose from could not be loaded, but your own work too. <button type="button" class="link" @click="retry">Try again</button></p>
  <template v-for="group in groups" :key="group.name">
    <p class="muted add-group-of">{{ group.name }}</p>
    <div class="upd-chips" role="group" :aria-label="group.name">
      <button v-for="(tag, i) in group.shown" :key="tag" type="button" @click="add(tag, i, $event)">{{ tag.slice(group.name.length + 2) }}</button>
      <button v-if="group.more" type="button" class="link" @click="whole.add(group.name)">{{ group.more }} more<span class="sr"> of {{ group.name }}</span></button>
    </div>
  </template>
</template>
