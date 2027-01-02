<script setup lang="ts">
import { computed, nextTick, shallowRef, useTemplateRef } from 'vue';
import { emptyValues } from '../../form/values';
import Icon from '../Icon.vue';
import ModalBox from '../post/ModalBox.vue';
import '../post/post.css';
import PartRow from './PartRow.vue';
import { isThere, type PartKey, PARTS } from './parts';
import PostPreview from './PostPreview.vue';
import { ACCESS, accessOf, isOurs, PRIVATE, stepOf } from './steps';
import UnknownRow from './UnknownRow.vue';
import { useForm } from './useForm';
import { nameOfPart, othersIn } from './useTodo';

/** The last step: what is still open, and the whole post. Everything in it opens in a box, so nobody has to leave it. */
const props = defineProps<{ /** GameBanana's own form. */ original: string }>();
const { values, copy, todo, shown, tried, target, go } = useForm();

const stops = computed(() => todo.value.filter(({ must }) => must));
const UNSEEN: PartKey[] = ['issues', 'donations', 'ripe', 'toc', 'jam', 'contest', 'wip', 'project', 'locked'];
/** Only a change of it is worth a line, because most posts have none. It opens with the text. */
const hasOther = (part: PartKey) => shown(part) !== PARTS[part].shown(emptyValues(), copy.value);
const unseen = computed(() => UNSEEN.filter((part) => isThere(part, values.value, copy.value) && (part !== 'toc' || hasOther(part))));
const others = computed(() => othersIn(values.value, copy.value, props.original));
const shownOf = (id: string) => {
  const field = copy.value?.parts.find((one) => one.id === id)?.fields[0];
  const value = values.value.plain[id] ?? field?.value ?? '';
  return field?.options.find(([one]) => one === value)?.[1] ?? value;
};

const root = useTemplateRef('root');
/** What is open in the box: parts of ours, or one of GameBanana. */
const box = shallowRef<string[]>([]);
const title = computed(() => box.value.map((id) => (isOurs(id) ? PARTS[id].title : nameOfPart(id, copy.value))).join(', '));
async function edit(parts: string[]): Promise<void> {
  const [first] = parts as [string];
  // It stands in the bar.
  if (first === ACCESS) return go(ACCESS);
  for (const id of parts) tried.add(stepOf(id));
  box.value = parts;
  await nextTick();
  target.value = { part: first };
}
/** The focus goes back to what opened it. That can be gone by now, such as a line of what was open. */
async function close(): Promise<void> {
  const [first] = box.value as [string];
  target.value = null;
  box.value = [];
  await nextTick();
  const now = (root.value!.getRootNode() as ShadowRoot).activeElement;
  if (now && now !== document.body && root.value!.contains(now)) return;
  (root.value!.querySelector<HTMLElement>(`button[data-parts~="${CSS.escape(first)}"]`) ?? root.value!).focus();
}
</script>

<template>
  <div ref="root" class="post add-check" tabindex="-1">
    <section v-if="todo.length" class="add-open">
      <h3>{{ stops.length ? 'Not ready yet' : 'You can post this, and it can still be better' }}</h3>
      <ul>
        <li v-for="{ id, title: name, why, act } in todo" :key="id"><span><b>{{ name }}</b><small class="muted">{{ why }}</small></span><button type="button" class="btn" @click="edit([id])">{{ act === 'Show it' ? act : 'Fill in' }}<span class="sr"> {{ name }}</span></button></li>
      </ul>
    </section>
    <p v-else class="add-complete"><Icon name="circle-check" />Nothing is missing. This is a complete post.</p>

    <p v-if="accessOf(values, copy) === PRIVATE" class="add-hidden"><Icon name="eye-off" />At first only you can see it, with the people you let in, the leaders of its studio and the moderators of GameBanana.</p>
    <PostPreview @edit="edit" />

    <template v-if="unseen.length || others.length">
      <h3 class="upd-optional">Settings that do not show on the post</h3>
      <div class="upd-folds">
        <div v-for="part in unseen" :key="part" class="upd-fold"><button type="button" :data-parts="part" @click="edit([part])"><b>{{ PARTS[part].title }}</b><span :class="{ muted: !PARTS[part].filled(values, copy) }">{{ shown(part) }}</span><Icon name="pencil" /></button></div>
        <div v-for="one in others" :key="one.id" class="upd-fold"><button type="button" :data-parts="one.id" @click="edit([one.id])"><b>{{ nameOfPart(one.id, copy) }}</b><span :class="{ muted: !(one.id in values.plain) }">{{ one.original ? 'As GameBanana has it' : shownOf(one.id) }}</span><Icon name="pencil" /></button></div>
      </div>
    </template>
    <p class="add-instead muted">You can also use <a class="link" target="_blank" :href="original">GameBanana's own form</a>. Nothing you filled in here is taken along.</p>

    <ModalBox v-if="box.length" wide :title="title" @close="close">
      <template v-for="id in box" :key="id">
        <PartRow v-if="isOurs(id)" boxed :part="id" :whenGone="() => {}" />
        <template v-else><UnknownRow v-for="one in others.filter((other) => other.id === id)" :key="one.id" v-bind="one" :whenGone="close" /></template>
      </template>
      <template #foot><div class="upd-send"><button type="button" class="btn main" @click="close">Done</button></div></template>
    </ModalBox>
  </div>
</template>
