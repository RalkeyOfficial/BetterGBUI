<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { player, readySound, toggleSound } from '../browse/player';
import SoundControls from '../browse/SoundControls.vue';
import Icon from '../Icon.vue';
import { usePost } from './context';

const { post } = usePost();
const chosen = computed(() => player.key === post.key);
// Its length and controls are there before it plays.
onMounted(() => readySound(post.key, post.sound));
const plays = computed(() => chosen.value && player.playing);
</script>

<template>
  <section class="o3">
    <h2>Listen</h2>
    <div class="listen">
      <button type="button" class="play" :aria-label="plays ? 'Pause' : 'Play'" @click="toggleSound(post.key, post.sound)"><Icon :name="plays ? 'pause' : 'play'" /></button>
      <SoundControls v-if="chosen" :sound="post.key" />
      <span v-else class="muted">Play the sound</span>
    </div>
  </section>
</template>
