<script setup lang="ts">
import type { Member } from '../../api/people';
import Icon from '../Icon.vue';

defineProps<{ who: Member; large?: boolean }>();
</script>

<template>
  <span class="portrait" :class="{ large }">
    <img v-if="who.avatar" :src="who.avatar" alt="" loading="lazy" />
    <Icon v-else name="user" />
    <img v-if="who.hoverAvatar" class="over" :src="who.hoverAvatar" alt="" loading="lazy" />
  </span>
</template>
