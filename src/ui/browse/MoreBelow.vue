<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, useTemplateRef, watch } from 'vue';
import { full } from '../format';
import type { List } from './useList';

const props = defineProps<{ list: List<any>; /** What the list holds, such as "mods". */ what?: string; total?: number }>();

/** A long list waits for a click now and then. Without that, nobody could reach the footer. */
const AT_ONCE = 3;
const waits = computed(() => props.list.state.value === 'ready' && props.list.pages.value % AT_ONCE === 0);

const mark = useTemplateRef('mark');
let observer: IntersectionObserver | undefined;

onMounted(() => {
  observer = new IntersectionObserver((seen) => seen.some((s) => s.isIntersecting) && !waits.value && props.list.more(), { rootMargin: '700px' });
  observer.observe(mark.value!);
});
onBeforeUnmount(() => observer?.disconnect());

// The observer only reports changes. When the end is still in view after a page, it has to look again.
watch(props.list.items, async () => {
  await nextTick();
  if (!mark.value) return;
  observer?.unobserve(mark.value);
  observer?.observe(mark.value);
});

function more(event: Event) {
  const before = props.list.items.value.length;
  const keyboard = (event.currentTarget as HTMLElement).matches(':focus-visible');
  props.list.more();
  if (!keyboard) return;
  // The button goes away, so the keyboard moves on to what it brought.
  const stop = watch(props.list.state, async (state) => {
    if (state === 'loading') return;
    stop();
    await nextTick();
    const items = mark.value?.previousElementSibling?.children;
    items?.[before]?.querySelector<HTMLElement>('a:not([tabindex="-1"]), button')?.focus();
  });
}
</script>

<template>
  <div ref="mark" class="end" role="status">
    <template v-if="list.state.value === 'failed'">
      <p>{{ list.items.value.length ? 'The rest' : 'This list' }} could not be loaded.</p>
      <button type="button" class="link" @click="list.retry">Try again</button>
    </template>
    <p v-else-if="list.state.value === 'done' && list.items.value.length">That is everything.</p>
    <p v-else-if="list.state.value === 'loading'">Loading{{ list.items.value.length ? ' more' : '' }}…</p>
    <button v-if="waits" type="button" class="btn" @click="more">Show more</button>
    <p v-if="list.state.value === 'ready' && list.items.value.length">{{ full(list.items.value.length) }} of {{ full(Math.max(total ?? list.total.value, list.items.value.length)) }}{{ what ? ` ${what}` : '' }}</p>
  </div>
</template>
