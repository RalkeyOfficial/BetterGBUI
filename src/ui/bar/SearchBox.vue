<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue';
import { apiGet } from '../../api/client';
import { gb } from '../../origin';
import { kept } from '../../queries/client';
import { keys } from '../../queries/keys';
import Icon from '../Icon.vue';
import { goTo, useAddress, useView } from '../views/router';

const text = ref('');
const words = ref<string[]>([]);
const root = useTemplateRef('root');
const input = useTemplateRef('input');
let timer: ReturnType<typeof setTimeout> | undefined;
let latest = 0;

const resultsHref = (word: string) => gb(`/search?_sSearchString=${encodeURIComponent(word)}`);

function onInput() {
  clearTimeout(timer);
  const query = text.value.trim();
  const turn = ++latest;
  if (!query) {
    words.value = [];
    return;
  }
  timer = setTimeout(async () => {
    // Suggestions are an extra. Without them, searching still works.
    const found = await kept([...keys.search, 'words', query], (signal) => apiGet<string[]>(`Util/Search/Suggestions?_sSearchString=${encodeURIComponent(query)}`, { signal })).catch(() => []);
    if (turn === latest) words.value = Array.isArray(found) ? found : [];
  }, 150);
}

function close() {
  clearTimeout(timer);
  latest++;
  words.value = [];
}

const view = useView();

/** On the results the field holds what they are for. */
const searchedFor = (url: URL) => (url.pathname === '/search' ? url.searchParams.get('_sSearchString') ?? '' : null);
watch(
  useAddress(),
  (now, before) => {
    const words = searchedFor(now);
    if (words !== null) text.value = words;
    else if (before && searchedFor(before) !== null) text.value = '';
  },
  { immediate: true },
);

/** On our own pages the results come without loading a new page. */
function onSubmit(event: Event) {
  const query = text.value.trim();
  close();
  if (!view.value) return;
  event.preventDefault();
  if (query) goTo(resultsHref(query));
}

function onEscape(event: KeyboardEvent) {
  // Without suggestions, Escape empties the field, as browsers do.
  if (!words.value.length) return;
  event.preventDefault();
  close();
  input.value?.focus();
}

function move(step: number) {
  const stops: HTMLElement[] = [input.value!, ...root.value!.querySelectorAll<HTMLElement>('.panel a')];
  const current = stops.indexOf((root.value!.getRootNode() as ShadowRoot).activeElement as HTMLElement);
  stops[Math.min(Math.max(current + step, 0), stops.length - 1)]!.focus();
}

function onOutside(event: Event) {
  if (root.value && !event.composedPath().includes(root.value)) close();
}

function onFocusOut(event: FocusEvent) {
  const next = event.relatedTarget as Node | null;
  if (next && !root.value?.contains(next)) close();
}

onMounted(() => document.addEventListener('pointerdown', onOutside, true));
onBeforeUnmount(() => {
  close();
  document.removeEventListener('pointerdown', onOutside, true);
});
</script>

<template>
  <form
    ref="root"
    class="search"
    role="search"
    :action="gb('/search')"
    @submit="onSubmit"
    @keydown.escape="onEscape"
    @keydown.down.prevent="move(1)"
    @keydown.up.prevent="move(-1)"
    @focusout="onFocusOut"
  >
    <input
      ref="input"
      v-model="text"
      type="search"
      name="_sSearchString"
      placeholder="Search GameBanana"
      aria-label="Search GameBanana"
      autocomplete="off"
      required
      @input="onInput"
    />
    <button type="submit" class="go" aria-label="Search" title="Search"><Icon name="search" /></button>
    <div v-if="words.length" class="panel left">
      <ul aria-label="Suggested searches">
        <li v-for="word in words" :key="word">
          <a :href="resultsHref(word)" @click="close">{{ word }}</a>
        </li>
      </ul>
    </div>
  </form>
</template>

<style>
.search {
  position: relative;
  flex: 1;
  max-width: 520px;
}

.search > .go {
  position: absolute;
  top: 1px;
  right: 1px;
  display: grid;
  place-items: center;
  width: 44px;
  height: 38px;
  padding: 0;
  border-left: 1px solid var(--line);
  border-radius: 0 5px 5px 0;
  color: var(--muted);
}

.search > .go:hover {
  background: var(--over);
  color: var(--text);
}

.search input {
  width: 100%;
  height: 40px;
  padding: 0 52px 0 14px;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--raised);
  color: inherit;
  font: inherit;
}

.search input::placeholder {
  color: var(--muted);
  opacity: 1;
}

.search > .panel {
  right: 0;
  left: 0;
  width: auto;
}
</style>
