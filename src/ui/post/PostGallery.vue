<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';
import { amount } from '../format';
import Icon from '../Icon.vue';
import { usePost } from './context';
import ShotImage from './ShotImage.vue';

const { post } = usePost();

const at = ref(0);
const playing = ref(false);
const large = ref(false);
const dialog = useTemplateRef('dialog');
const strip = useTemplateRef('strip');
const item = computed(() => post.media[at.value]!);
const pictures = computed(() => post.media.filter((m) => m.kind === 'picture').length);
const caption = computed(() => item.value.caption);

function show(index: number): void {
  at.value = index;
}

function turn(by: number): void {
  const count = post.media.length;
  do show((at.value + by + count) % count);
  // Only pictures can be shown at full size.
  while (large.value && pictures.value && item.value.kind !== 'picture');
}

watch(at, async () => {
  playing.value = false;
  await nextTick();
  const current = strip.value?.querySelector<HTMLElement>('[aria-current]');
  if (strip.value && current) strip.value.scrollLeft = current.offsetLeft - strip.value.clientWidth / 2 + current.offsetWidth / 2;
});

async function open(): Promise<void> {
  large.value = true;
  await nextTick();
  dialog.value?.showModal();
}

function onArrow(event: KeyboardEvent): void {
  if (post.media.length < 2 || !/^Arrow(Left|Right)$/.test(event.key)) return;
  event.preventDefault();
  turn(event.key === 'ArrowLeft' ? -1 : 1);
}

let from = 0;
const onTouch = (event: TouchEvent) => void (from = event.touches[0]!.clientX);
function onLetGo(event: TouchEvent): void {
  const moved = event.changedTouches[0]!.clientX - from;
  if (post.media.length > 1 && Math.abs(moved) > 50) turn(moved > 0 ? -1 : 1);
}

// Fingers scroll the row by themselves, a mouse has to be helped.
const NUDGE = 4;
const dragging = ref(false);
let held: { x: number; left: number } | null = null;

function onGrab(event: PointerEvent): void {
  dragging.value = false;
  held = event.pointerType === 'mouse' && event.button === 0 ? { x: event.clientX, left: strip.value!.scrollLeft } : null;
}
function onDrag(event: PointerEvent): void {
  if (!held) return;
  const moved = event.clientX - held.x;
  if (!dragging.value && Math.abs(moved) <= NUDGE) return;
  if (!dragging.value) strip.value!.setPointerCapture(event.pointerId);
  dragging.value = true;
  strip.value!.scrollLeft = held.left - moved;
}
const onRelease = () => void (held = null);
/** Letting go of the row is a click too. A click by keyboard has no `detail`. */
function onStripClick(event: MouseEvent): void {
  if (dragging.value && event.detail) event.stopPropagation();
  dragging.value = false;
}
</script>

<template>
  <section v-if="item" class="shots o2" :aria-label="`${amount(post.media.length, 'picture')} and videos`" @keydown="onArrow">
    <div class="stage" @touchstart.passive="onTouch" @touchend.passive="onLetGo">
      <iframe v-if="playing" :src="item.play" :title="item.caption" allow="autoplay; fullscreen; encrypted-media" />
      <a v-else-if="item.kind === 'link'" class="shot-view" :href="item.play" rel="noopener"><span class="film-mark"><span><Icon name="external-link" />Watch on {{ item.caption }}</span></span></a>
      <button v-else type="button" class="shot-view" :aria-label="item.kind === 'picture' ? `Show picture ${at + 1} larger` : 'Play the video'" @click="item.kind === 'picture' ? open() : (playing = true)">
        <ShotImage v-if="item.large" :key="at" :media="item" />
        <span v-if="item.kind !== 'picture'" class="film-mark"><span><Icon name="play" />Play</span></span>
      </button>
      <template v-if="post.media.length > 1">
        <button type="button" class="turn left" aria-label="Previous picture" @click="turn(-1)"><Icon name="chevron-left" /></button>
        <button type="button" class="turn right" aria-label="Next picture" @click="turn(1)"><Icon name="chevron-right" /></button>
      </template>
    </div>
    <p v-if="caption || post.media.length > 1" class="under-shot"><span>{{ caption }}</span><span v-if="post.media.length > 1">{{ at + 1 }} of {{ post.media.length }}</span></p>
    <div v-if="post.media.length > 1" ref="strip" class="strip" :class="{ dragging }" @pointerdown="onGrab" @pointermove="onDrag" @pointerup="onRelease" @pointercancel="onRelease" @dragstart.prevent @click.capture="onStripClick">
      <button v-for="(m, i) in post.media" :key="i" type="button" :aria-label="`${m.kind === 'picture' ? 'Picture' : 'Video'} ${i + 1}`" :aria-current="i === at || undefined" @click="show(i)">
        <img v-if="m.small" :src="m.small" alt="" loading="lazy" />
        <span v-if="m.kind !== 'picture'" class="film-mark"><Icon name="play" /></span>
      </button>
    </div>
    <dialog v-if="large" ref="dialog" class="full-shot" aria-label="Picture" @close="large = false" @click.self="dialog?.close()" @touchstart.passive="onTouch" @touchend.passive="onLetGo">
      <ShotImage v-if="item.kind === 'picture'" :key="at" :media="item" @click="dialog?.close()" />
      <p><span>{{ caption }}</span><span class="muted">{{ at + 1 }} of {{ post.media.length }}</span></p>
      <template v-if="pictures > 1">
        <button type="button" class="turn left" aria-label="Previous picture" @click="turn(-1)"><Icon name="chevron-left" /></button>
        <button type="button" class="turn right" aria-label="Next picture" @click="turn(1)"><Icon name="chevron-right" /></button>
      </template>
      <button type="button" class="shut" aria-label="Close" @click="dialog?.close()"><Icon name="x" /></button>
    </dialog>
  </section>
</template>
