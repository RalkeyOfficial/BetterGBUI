<script setup lang="ts">
import { onBeforeUnmount } from 'vue';
import { player, seekTo, setVolume, stopSound } from './player';

const props = defineProps<{ sound: string }>();

// A sound that can no longer be seen could not be stopped either.
onBeforeUnmount(() => player.key === props.sound && stopSound());
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const valueOf = (event: Event) => Number((event.target as HTMLInputElement).value);
</script>

<template>
  <span class="playing">
    <span v-if="player.failed" role="alert">This sound could not be played.</span>
    <template v-else>
      <input type="range" min="0" :max="player.length || 1" step="0.1" :value="player.time" aria-label="Position" @input="seekTo(valueOf($event))" />
      <small>{{ clock(player.time) }} / {{ clock(player.length) }}</small>
      <label><span>Volume</span><input type="range" aria-label="Volume" min="0" max="1" step="0.05" :value="player.volume" @input="setVolume(valueOf($event))" /></label>
    </template>
  </span>
</template>
