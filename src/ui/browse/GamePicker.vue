<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useId, useTemplateRef, watch } from 'vue';
import type { EntryGame } from '../../api/entries';
import { findGames } from '../../api/games';
import { account } from '../account';
import Icon from '../Icon.vue';

const props = defineProps<{
  label: string;
  hint: string;
  /** The game that was chosen. */
  value?: EntryGame | null;
  /** Looks like a search field instead of a choice. */
  lens?: boolean;
}>();
const emit = defineEmits<{ pick: [game: EntryGame]; clear: [] }>();

const listId = useId();
const root = useTemplateRef('root');
const input = useTemplateRef('input');
const text = ref(props.value?.name ?? '');
const open = ref(false);
const at = ref(-1);
const state = ref<'ready' | 'loading' | 'failed'>('ready');
const found = shallowRef<EntryGame[]>([]);
let timer: ReturnType<typeof setTimeout> | undefined;
let turn = 0;

const searching = computed(() => text.value.trim() !== '' && text.value !== props.value?.name);
const own = computed(() => {
  const games = account.value?.games.length ? account.value.games : (account.value?.trending ?? []);
  return games.slice(0, 8).map((g) => ({ id: g.id, name: g.name, icon: g.icon, url: g.url }));
});
const options = computed(() => (searching.value ? found.value : own.value));

watch(
  () => props.value,
  (value) => (text.value = value?.name ?? ''),
);

function show() {
  open.value = true;
  at.value = searching.value && options.value.length ? 0 : -1;
}

function close() {
  open.value = false;
  clearTimeout(timer);
  turn++;
}

function onInput() {
  clearTimeout(timer);
  const mine = ++turn;
  open.value = true;
  at.value = -1;
  if (!searching.value) return;
  state.value = 'loading';
  timer = setTimeout(async () => {
    try {
      const games = await findGames(text.value.trim());
      if (mine !== turn) return;
      found.value = games;
      state.value = 'ready';
      at.value = games.length ? 0 : -1;
    } catch {
      if (mine === turn) state.value = 'failed';
    }
  }, 200);
}

function choose(game: EntryGame) {
  close();
  text.value = props.lens ? '' : game.name;
  emit('pick', game);
}

function clear() {
  close();
  text.value = '';
  emit('clear');
  input.value?.focus();
}

function move(by: number) {
  if (!open.value) return show();
  const { length } = options.value;
  if (!length) return;
  at.value = (Math.max(at.value, by > 0 ? -1 : 0) + by + length) % length;
  root.value?.querySelectorAll('[role="option"]')[at.value]?.scrollIntoView({ block: 'nearest' });
}

function onEnter(event: KeyboardEvent) {
  if (!open.value) return;
  const game = options.value[at.value];
  // Without a choice, Enter still sends the form this field may be in.
  if (!game && !searching.value) return close();
  event.preventDefault();
  if (game) choose(game);
}

function onEscape(event: KeyboardEvent) {
  if (!open.value) return;
  event.stopPropagation();
  event.preventDefault();
  close();
}

function onLeave(event: FocusEvent) {
  if (root.value?.contains(event.relatedTarget as Node | null)) return;
  close();
  // A name that was not chosen from the list means nothing.
  text.value = props.value?.name ?? '';
}
const onOutside = (event: Event) => root.value && !event.composedPath().includes(root.value) && close();
onMounted(() => document.addEventListener('pointerdown', onOutside, true));
onBeforeUnmount(() => {
  close();
  document.removeEventListener('pointerdown', onOutside, true);
});
</script>

<template>
  <div ref="root" class="picker" :class="{ lens }" @focusout="onLeave">
    <Icon v-if="lens" name="search" />
    <input
      ref="input"
      v-model="text"
      type="text"
      role="combobox"
      autocomplete="off"
      aria-autocomplete="list"
      :aria-label="label"
      :placeholder="hint"
      :aria-expanded="open"
      :aria-controls="open ? listId : undefined"
      :aria-activedescendant="open && at >= 0 ? `${listId}-${at}` : undefined"
      @focus="show"
      @click="show"
      @input="onInput"
      @keydown.down.prevent="move(1)"
      @keydown.up.prevent="move(-1)"
      @keydown.enter="onEnter"
      @keydown.escape="onEscape"
    />
    <button v-if="value" type="button" class="wipe" aria-label="Any game" @click="clear"><Icon name="x" /></button>
    <Icon v-else-if="!lens" name="chevron-down" />
    <div v-if="open" class="options">
      <p v-if="!searching && own.length">{{ account?.games.length ? 'My games' : 'Trending games' }}</p>
      <p v-else-if="!searching">Type the name of a game.</p>
      <p v-else-if="state === 'failed'" role="alert">Games could not be searched. Try again in a moment.</p>
      <p v-else-if="state === 'loading' && !found.length" role="status">Searching…</p>
      <p v-else-if="!found.length" role="status">No game with that name.</p>
      <div :id="listId" role="listbox" :aria-label="label">
        <!-- Not a button: the focus stays in the field, so the list does not close before the click. -->
        <div
          v-for="(game, i) in options"
          :id="`${listId}-${i}`"
          :key="game.id"
          role="option"
          :aria-selected="i === at"
          @pointerdown.prevent
          @click="choose(game)"
        >
          <img v-if="game.icon" :src="game.icon" alt="" />{{ game.name }}
        </div>
      </div>
    </div>
  </div>
</template>
