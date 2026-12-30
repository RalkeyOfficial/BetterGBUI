<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue';
import { apiGet } from '../../api/client';
import { gb } from '../../origin';
import Icon from '../Icon.vue';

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
    const found = await apiGet<string[]>(`Util/Search/Suggestions?_sSearchString=${encodeURIComponent(query)}`).catch(() => []);
    if (turn === latest) words.value = Array.isArray(found) ? found : [];
  }, 150);
}

function close() {
  clearTimeout(timer);
  latest++;
  words.value = [];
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
    @keydown.escape="onEscape"
    @keydown.down.prevent="move(1)"
    @keydown.up.prevent="move(-1)"
    @focusout="onFocusOut"
  >
    <Icon name="search" />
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
    <div v-if="words.length" class="panel left">
      <ul aria-label="Suggested searches">
        <li v-for="word in words" :key="word">
          <a :href="resultsHref(word)">{{ word }}</a>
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

.search > .icon {
  position: absolute;
  top: 10px;
  left: 12px;
  color: var(--muted);
  pointer-events: none;
}

.search input {
  width: 100%;
  height: 40px;
  padding: 0 12px 0 42px;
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
