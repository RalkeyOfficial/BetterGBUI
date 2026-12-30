<script setup lang="ts">
import { computed } from 'vue';
import type { Entry } from '../../api/entries';
import { ago, full, isRecent, short } from '../format';
import Icon from '../Icon.vue';
import MadeTitle from './MadeTitle.vue';
import PlayButton from './PlayButton.vue';
import { player } from './player';
import SoundControls from './SoundControls.vue';

const props = defineProps<{ entry: Entry; withGame?: boolean; added?: boolean }>();

const about = computed(() =>
  [props.withGame && props.entry.game?.name, props.entry.category, props.entry.by && `by ${props.entry.by}`].filter(Boolean).join(', '),
);
const settled = computed(() => /^(solved|answered|completed|closed|resolved)/i.test(props.entry.state));
const time = computed(() => (!props.added && props.entry.updated) || props.entry.added);
</script>

<template>
  <li class="line" :class="{ sound: entry.model === 'Sound' }">
    <PlayButton v-if="entry.audio" :entry="entry" />
    <span v-else-if="entry.model === 'Sound'" class="play none" aria-hidden="true"><Icon name="music" /></span>
    <a :href="entry.url">
      <MadeTitle :name="entry.name" :look="entry.look" />
      <small>{{ about }}</small>
    </a>
    <span class="facts">
      <span v-if="entry.state" class="state" :class="{ done: settled }">{{ entry.state }}</span>
      <span v-if="entry.posts" class="posts-count" :title="`${full(entry.posts)} comments`"><Icon name="message-square" />{{ short(entry.posts) }}</span>
      <span v-if="entry.views" :title="`${full(entry.views)} views`">{{ short(entry.views) }} views</span>
      <span v-if="time" class="when" :class="{ new: isRecent(time) }">{{ ago(time) }}</span>
    </span>
    <SoundControls v-if="player.key === entry.key" :sound="entry.key" />
  </li>
</template>
