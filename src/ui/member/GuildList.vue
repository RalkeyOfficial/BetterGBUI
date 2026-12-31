<script setup lang="ts">
import type { Guild } from '../../api/profile';

defineProps<{ guilds: Guild[] }>();
</script>

<template>
  <ul class="guild-list">
    <li v-for="guild in guilds" :key="guild.key">
      <a :href="guild.url" :title="guild.name"><img v-if="guild.banner" :src="guild.banner" :alt="guild.name" loading="lazy" /><template v-else><img v-if="guild.flag" :src="guild.flag" alt="" loading="lazy" /><b>{{ guild.name }}</b></template></a>
    </li>
  </ul>
</template>
