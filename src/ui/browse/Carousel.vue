<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue';
import type { Entry } from '../../api/entries';
import { loadBest } from '../../api/games';
import { viewHref } from '../../mode';
import { keys } from '../../queries/keys';
import { short } from '../format';
import Icon from '../Icon.vue';
import Choices from './Choices.vue';
import PartFailed from './PartFailed.vue';
import { isShown, showAnyway } from './shown';
import { useLoad } from './useLoad';

const props = defineProps<{ game: number; name: string }>();

const PERIODS = [
  { value: 'today', name: 'Today' },
  { value: 'week', name: 'This week' },
  { value: 'month', name: 'This month' },
  { value: '3month', name: '3 months' },
  { value: '6month', name: '6 months' },
  { value: 'year', name: 'This year' },
  { value: 'alltime', name: 'All time' },
];
/** How long one period stays, in milliseconds. */
const TURN = 7000;
const GAP = 12;

const best = useLoad((signal) => loadBest(props.game, signal), () => [...keys.game(props.game), 'best']);
const slides = computed(() =>
  PERIODS.map((period) => ({ ...period, winners: (best.data.value ?? []).filter((e) => e.period === period.value) })).filter((s) => s.winners.length),
);

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const at = ref(0);
const playing = ref(!still);
const running = ref(false);
const spent = ref(0);
const root = useTemplateRef('root');
const track = useTemplateRef('track');
const period = computed({
  get: () => slides.value[at.value]?.value ?? '',
  set: (value) => show(slides.value.findIndex((s) => s.value === value)),
});

function mark(index: number) {
  if (index === at.value) return;
  spent.value = 0;
  at.value = index;
}

function show(index: number) {
  if (!track.value) return;
  const near = Math.abs(index - at.value) === 1;
  spent.value = 0;
  mark(index);
  track.value.scrollTo({ left: index * (track.value.clientWidth + GAP), behavior: near && !still ? 'smooth' : 'instant' });
}
const step = (by: number) => show((at.value + by + slides.value.length) % slides.value.length);

// Swiping moves the track without us.
function onScrollEnd() {
  if (track.value) mark(Math.round(track.value.scrollLeft / (track.value.clientWidth + GAP)));
}

watch(at, async () => {
  await nextTick();
  const row = root.value?.querySelector<HTMLElement>('.choices');
  const chosen = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
  if (row && chosen) row.scrollLeft = chosen.offsetLeft - row.offsetLeft - (row.clientWidth - chosen.offsetWidth) / 2;
});
watch(
  () => props.game,
  () => {
    at.value = 0;
    spent.value = 0;
  },
);

// It moves on by itself, but not while someone looks at it closely or cannot see it.
let last = performance.now();
let timer: ReturnType<typeof setInterval> | undefined;
let pointed = false;
const point = (event: PointerEvent, on: boolean) => (pointed = on && event.pointerType === 'mouse');

function tick() {
  const passed = performance.now() - last;
  last = performance.now();
  if (!root.value || slides.value.length < 2) return;
  const box = root.value.getBoundingClientRect();
  const seen = box.bottom > 80 && box.top < window.innerHeight - 80;
  const focused = root.value.querySelector(':focus-visible:not(.turner)') !== null;
  running.value = playing.value && !pointed && !focused && seen && !document.hidden;
  if (running.value) spent.value += passed;
  if (spent.value >= TURN) step(1);
}

onMounted(() => (timer = setInterval(tick, 100)));
onBeforeUnmount(() => clearInterval(timer));
const onResize = () => track.value?.scrollTo({ left: at.value * (track.value.clientWidth + GAP), behavior: 'instant' });
onMounted(() => window.addEventListener('resize', onResize));
onBeforeUnmount(() => window.removeEventListener('resize', onResize));

const covered = (entry: Entry) => entry.covered && !isShown(entry.key);
const pictureOf = (entry: Entry, big: boolean) => (covered(entry) ? entry.blurred : big ? entry.large : entry.picture);
</script>

<template>
  <PartFailed v-if="best.failed.value" :what="`The best of ${name}`" @retry="best.retry" />
  <section v-else-if="!best.data.value || slides.length" ref="root" class="best" :aria-label="`Best of ${name}`">
    <div class="head">
      <h2>Best of</h2>
      <Choices v-model="period" label="Best of" :options="slides" />
      <span v-if="slides.length > 1" class="arrows">
        <button type="button" class="turner" :aria-label="playing ? 'Pause' : 'Play'" @click="playing = !playing">
          <svg class="ring" :class="{ runs: running }" viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="20" r="17.5" />
            <circle class="spent" cx="20" cy="20" r="17.5" pathLength="100" :style="{ strokeDashoffset: 100 - (spent / TURN) * 100 }" />
          </svg>
          <Icon :name="playing ? 'pause' : 'play'" />
        </button>
        <button type="button" class="btn" aria-label="Previous" @click="step(-1)"><Icon name="chevron-left" /></button>
        <button type="button" class="btn" aria-label="Next" @click="step(1)"><Icon name="chevron-right" /></button>
      </span>
      <a class="link" :href="viewHref({ name: 'game', id: game, tab: 'featured' })">All featured</a>
    </div>
    <div ref="track" class="slides" @scrollend="onScrollEnd" @pointerenter="point($event, true)" @pointerleave="point($event, false)">
      <div v-if="!slides.length" class="slide" aria-hidden="true"><span class="win big" /><span class="win" /><span class="win" /></div>
      <div v-for="(slide, i) in slides" :key="slide.value" class="slide" role="group" :aria-label="slide.name" :inert="i !== at">
        <component
          :is="covered(entry) ? 'button' : 'a'"
          v-for="(entry, n) in slide.winners"
          :key="entry.key"
          class="win"
          :class="{ big: !n }"
          :type="covered(entry) ? 'button' : undefined"
          :href="covered(entry) ? undefined : entry.url"
          @click="covered(entry) && showAnyway(entry.key)"
        >
          <img v-if="pictureOf(entry, !n)" :src="pictureOf(entry, !n)!" alt="" :loading="i ? 'lazy' : undefined" />
          <span v-if="covered(entry)" class="cover"><Icon name="eye-off" />Sensitive, click to show</span>
          <span class="plate">
            <strong>{{ entry.name }}</strong>
            <span v-if="!n && entry.about" class="says">{{ entry.about }}</span>
            <span class="says who">
              {{ [entry.category, entry.by && `by ${entry.by}`].filter(Boolean).join(', ') }}
              <span class="nums">
                <span title="Likes"><Icon name="heart" />{{ short(entry.likes) }}</span>
                <span title="Comments"><Icon name="message-square" />{{ short(entry.posts) }}</span>
              </span>
            </span>
          </span>
        </component>
      </div>
    </div>
  </section>
</template>
