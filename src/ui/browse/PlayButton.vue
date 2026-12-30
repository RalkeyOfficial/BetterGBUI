<script setup lang="ts">
import { computed } from 'vue';
import type { Entry } from '../../api/entries';
import Icon from '../Icon.vue';
import { player, toggleSound } from './player';

const props = defineProps<{ entry: Entry }>();

const plays = computed(() => player.key === props.entry.key && player.playing);
</script>

<template>
  <button type="button" class="play" :aria-label="`${plays ? 'Pause' : 'Play'} ${entry.name}`" @click="toggleSound(entry.key, entry.audio!)">
    <Icon :name="plays ? 'pause' : 'play'" />
  </button>
</template>
