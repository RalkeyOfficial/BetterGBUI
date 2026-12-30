<script setup lang="ts">
import { short } from '../format';
import Icon from '../Icon.vue';

defineProps<{ name: string; url: string; banner: string; mods?: number | null }>();
</script>

<template>
  <a class="game-tile" :href="url">
    <img v-if="banner" :src="banner" alt="" loading="lazy" />
    <span v-else class="blank"><Icon name="gamepad-2" /></span>
    <b>{{ name }}</b>
    <small v-if="mods">{{ short(mods) }} mods</small>
  </a>
</template>
