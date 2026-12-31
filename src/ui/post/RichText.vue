<script setup lang="ts">
import { computed, inject } from 'vue';
import { GROUND } from '../../style/worn';
import { postHtml } from '../safeHtml';

const props = defineProps<{ html: string; /** Gives headings an id, to jump to. */ anchors?: boolean }>();

const ground = inject(GROUND, null);
const made = computed(() => postHtml(props.html, props.anchors, ground?.value));

function toggle(event: Event): void {
  const target = event.target as Element;
  const video = target.closest<HTMLElement>('[data-video]')?.dataset.video;
  if (video) {
    const frame = document.createElement('iframe');
    frame.src = `https://www.youtube-nocookie.com/embed/${video}?autoplay=1`;
    frame.title = 'Video on YouTube';
    frame.allow = 'autoplay; fullscreen; encrypted-media';
    frame.className = 'film-frame';
    target.closest('[data-video]')!.replaceWith(frame);
    return;
  }
  const spoiler = target.closest('.Spoiler');
  if (!spoiler) return;
  const open = spoiler.classList.toggle('open');
  spoiler.setAttribute('aria-expanded', String(open));
  // Its name hides what is in it from a screen reader.
  if (open) spoiler.removeAttribute('aria-label');
  else spoiler.setAttribute('aria-label', 'Spoiler');
}

function onKey(event: KeyboardEvent): void {
  if (!(event.target as Element).matches('.Spoiler') || (event.key !== 'Enter' && event.key !== ' ')) return;
  event.preventDefault();
  toggle(event);
}
</script>

<template>
  <div class="prose" @click="toggle" @keydown="onKey" v-html="made.html" />
</template>
