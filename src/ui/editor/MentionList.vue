<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';
import type { MentionMenu } from './createEditor';

const props = defineProps<{ menu: MentionMenu }>();
const at = ref(0);
const list = useTemplateRef('list');
watch(() => props.menu.people, () => (at.value = 0));

const ROOM = 260;
const place = computed(() => {
  const spot = props.menu.at;
  if (!spot) return {};
  const up = window.innerHeight - spot.bottom < ROOM;
  return { left: `${Math.min(spot.left, document.documentElement.clientWidth - 236)}px`, ...(up ? { bottom: `${window.innerHeight - spot.top + 4}px` } : { top: `${spot.bottom + 4}px` }) };
});

/** The cursor stays in the text, so its keys come through here. */
function onKey(event: KeyboardEvent): boolean {
  const { people } = props.menu;
  if (!people.length) return false;
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    at.value = (at.value + (event.key === 'ArrowDown' ? 1 : people.length - 1)) % people.length;
    nextTick(() => list.value?.children[at.value]?.scrollIntoView({ block: 'nearest' }));
    return true;
  }
  if (event.key !== 'Enter' && event.key !== 'Tab') return false;
  props.menu.choose(people[at.value]!);
  return true;
}
defineExpose({ onKey });
</script>

<template>
  <div class="mention-list" :style="place">
    <ul v-if="menu.people.length" ref="list" role="listbox" aria-label="Members">
      <li v-for="(person, i) in menu.people" :key="person.id" role="option" :aria-selected="i === at" @mousedown.prevent @click="menu.choose(person)">{{ person.name }}</li>
    </ul>
    <p v-else class="muted" role="status">{{ menu.loading ? 'Searching…' : 'No member with that name' }}</p>
  </div>
</template>
