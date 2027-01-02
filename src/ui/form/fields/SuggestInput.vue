<script setup lang="ts" generic="T extends { name: string; about: string; url?: string }">
import { computed, ref, shallowRef, useId, useTemplateRef, watch } from 'vue';
import { keys } from '../../../queries/keys';
import { useLoad } from '../../browse/useLoad';
import { sightOf } from '../../sight';
import { useTyping } from './useTyping';

/** A name to type, with suggestions for it. Those never stand in the way of typing something else. */
const props = defineProps<{
  label: string;
  placeholder: string;
  /** What is searched for, such as "members", to remember the answers by. */
  of: string;
  find(text: string, signal: AbortSignal): Promise<T[]>;
  /** What is known without asking, which comes first. */
  known?: T[];
}>();
const text = defineModel<string>({ required: true });
const emit = defineEmits<{ choose: [one: T] }>();

/** Fewer letters than this find too much. */
const LEAST = 2;
const { asked, type } = useTyping();
const { data, failed } = useLoad((signal) => props.find(asked.value, signal), () => [...keys.search, `${props.of} of a form`, asked.value], () => asked.value.length >= LEAST);
/** The last answer stays while the next one is on its way, and so does a failure. */
const found = shallowRef<T[]>([]);
const isLost = ref(false);
watch([data, failed, asked], () => {
  if (asked.value.length < LEAST) [found.value, isLost.value] = [[], false];
  else if (data.value) [found.value, isLost.value] = [data.value, false];
  else if (failed.value) [found.value, isLost.value] = [[], true];
});
const all = computed(() => {
  const part = text.value.trim().toLowerCase();
  const own = part.length < LEAST ? [] : (props.known ?? []).filter(({ name }) => name.toLowerCase().includes(part));
  return [...own, ...found.value.filter((one) => !own.some(({ name, url }) => name === one.name && url === one.url))];
});

const isOpen = ref(false);
/** The one the arrow keys are at. None at first, so that Enter never takes one by surprise. */
const at = ref(-1);
watch(all, () => (at.value = -1));
const isShown = computed(() => isOpen.value && all.value.length > 0);
const id = useId();
const list = useTemplateRef('list');

const MOST_HIGH = 290;
/** Between the field and the list, and below that. */
const GAP = 4;
const place = ref<{ isUp: boolean; high: number }>({ isUp: false, high: MOST_HIGH });
/** Goes up when there is no room below. */
watch([isShown, all], () => {
  if (!list.value) return;
  const { top, bottom } = list.value.parentElement!.firstElementChild!.getBoundingClientRect();
  const sight = sightOf(list.value.parentElement!);
  const [above, below] = [top - sight.top - 2 * GAP, sight.bottom - bottom - 2 * GAP];
  const isUp = below < Math.min(MOST_HIGH, list.value.scrollHeight) && above > below;
  place.value = { isUp, high: Math.min(MOST_HIGH, isUp ? above : below) };
}, { flush: 'post' });

function onInput(event: Event): void {
  const { value } = event.target as HTMLInputElement;
  // Reading it back gives the text of before, until the parent has the new one.
  text.value = value;
  type(value);
  isOpen.value = true;
}
function close(): void {
  isOpen.value = false;
  at.value = -1;
}
function choose(one: T): void {
  text.value = one.name;
  type('');
  close();
  emit('choose', one);
}
function onKey(event: KeyboardEvent): void {
  const { length } = all.value;
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (step && length) {
    isOpen.value = true;
    at.value = at.value < 0 ? (step > 0 ? 0 : length - 1) : (at.value + step + length) % length;
    list.value?.children[at.value]?.scrollIntoView({ block: 'nearest' });
  } else if (event.key === 'Enter' && isShown.value && at.value >= 0) choose(all.value[at.value]!);
  else if (event.key === 'Escape' && isShown.value) close();
  else return;
  event.preventDefault();
}
</script>

<template>
  <span class="add-suggest">
    <input
      type="text" role="combobox" autocomplete="off" spellcheck="false" :value="text" :placeholder="placeholder" :aria-label="label"
      aria-autocomplete="list" :aria-expanded="isShown" :aria-controls="isShown ? id : undefined" :aria-activedescendant="isShown && at >= 0 ? `${id}-${at}` : undefined"
      @input="onInput" @keydown="onKey" @blur="close"
    />
    <ul v-if="isShown" :id="id" ref="list" role="listbox" aria-label="Suggestions" :class="{ 'is-up': place.isUp }" :style="{ maxHeight: `${place.high}px` }">
      <li v-for="(one, i) in all" :id="`${id}-${i}`" :key="i" role="option" :aria-selected="i === at" @mousedown.prevent @click="choose(one)">{{ one.name }}<small>{{ one.about }}</small></li>
    </ul>
    <small v-if="isLost" role="status" class="muted">Searching does not work right now. You can type it yourself.</small>
  </span>
</template>
