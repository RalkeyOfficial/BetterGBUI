<script setup lang="ts">
import { computed } from 'vue';
import { short } from '../format';
import Icon from '../Icon.vue';
import { isShown, showAnyway } from './shown';

const props = defineProps<{
  name: string;
  url: string;
  banner: string;
  icon?: string;
  mods?: number | null;
  /** What to remember it by when it is sensitive. */
  sensitive?: string;
}>();

const covered = computed(() => !!props.sensitive && !isShown(props.sensitive));
</script>

<template>
  <div v-if="covered" class="game-tile">
    <button type="button" class="blank" :aria-label="`Sensitive content, show the picture of ${name}`" @click="showAnyway(sensitive!)"><Icon name="eye-off" /></button>
    <a :href="url"><b>{{ name }}</b></a>
  </div>
  <a v-else class="game-tile" :href="url">
    <img v-if="banner" :src="banner" alt="" loading="lazy" />
    <span v-else class="blank"><img v-if="icon" :src="icon" alt="" loading="lazy" /><Icon v-else name="gamepad-2" /></span>
    <b>{{ name }}</b>
    <small v-if="mods">{{ short(mods) }} mods</small>
  </a>
</template>
