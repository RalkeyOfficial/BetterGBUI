<script setup lang="ts">
import type { Position } from '../../api/guild';
import RichText from '../post/RichText.vue';

defineProps<{ positions: Position[] }>();
</script>

<template>
  <ul class="guild-jobs">
    <li v-for="one in positions" :key="one.key">
      <img v-if="one.game?.icon" :src="one.game.icon" alt="" loading="lazy" /><span v-else />
      <div>
        <b>{{ one.skill }}</b><span v-if="one.game" class="muted">{{ ' ' }}for <a :href="one.game.url">{{ one.game.name }}</a></span>
        <RichText v-if="one.notes" :html="one.notes" />
      </div>
      <slot :skill="one.skill" />
    </li>
  </ul>
</template>
