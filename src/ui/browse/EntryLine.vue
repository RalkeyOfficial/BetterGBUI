<script setup lang="ts">
import { computed, onBeforeUnmount } from 'vue';
import type { Entry } from '../../api/entries';
import { ago, full, isRecent, short } from '../format';
import Icon from '../Icon.vue';
import { player, seekTo, setVolume, stopSound, toggleSound } from './player';

const props = defineProps<{ entry: Entry; withGame?: boolean; added?: boolean }>();

const about = computed(() =>
  [props.withGame && props.entry.game?.name, props.entry.category, props.entry.by && `by ${props.entry.by}`].filter(Boolean).join(', '),
);
const settled = computed(() => /^(solved|answered|completed|closed|resolved)/i.test(props.entry.state));
const chosen = computed(() => player.key === props.entry.key);
// Its controls go with it.
onBeforeUnmount(() => chosen.value && stopSound());
const time = computed(() => (!props.added && props.entry.updated) || props.entry.added);
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
const valueOf = (event: Event) => Number((event.target as HTMLInputElement).value);
</script>

<template>
  <li class="line" :class="{ sound: entry.model === 'Sound' }">
    <button
      v-if="entry.audio"
      type="button"
      class="play"
      :aria-label="`${chosen && player.playing ? 'Pause' : 'Play'} ${entry.name}`"
      @click="toggleSound(entry.key, entry.audio)"
    >
      <Icon :name="chosen && player.playing ? 'pause' : 'play'" />
    </button>
    <span v-else-if="entry.model === 'Sound'" class="play none" aria-hidden="true"><Icon name="music" /></span>
    <a :href="entry.url">
      <strong>{{ entry.name }}</strong>
      <small>{{ about }}</small>
    </a>
    <span class="facts">
      <span v-if="entry.state" class="state" :class="{ done: settled }">{{ entry.state }}</span>
      <span v-if="entry.posts" class="posts-count" :title="`${full(entry.posts)} comments`"><Icon name="message-square" />{{ short(entry.posts) }}</span>
      <span v-if="entry.views" :title="`${full(entry.views)} views`">{{ short(entry.views) }} views</span>
      <span v-if="time" class="when" :class="{ new: isRecent(time) }">{{ ago(time) }}</span>
    </span>
    <span v-if="chosen" class="playing">
      <span v-if="player.failed" role="alert">This sound could not be played.</span>
      <template v-else>
        <input type="range" min="0" :max="player.length || 1" step="0.1" :value="player.time" aria-label="Position" @input="seekTo(valueOf($event))" />
        <small>{{ clock(player.time) }} / {{ clock(player.length) }}</small>
        <label><span>Volume</span><input type="range" min="0" max="1" step="0.05" :value="player.volume" @input="setVolume(valueOf($event))" /></label>
      </template>
    </span>
  </li>
</template>
