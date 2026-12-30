<script setup lang="ts">
import { computed } from 'vue';
import { postHtml } from '../safeHtml';

const props = defineProps<{ html: string; /** Gives headings an id, to jump to. */ anchors?: boolean }>();

const made = computed(() => postHtml(props.html, props.anchors));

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
  target.closest('.Spoiler')?.classList.toggle('open');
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
