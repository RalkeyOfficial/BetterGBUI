<script setup lang="ts">
import type { StudioSign } from '../../api/guildLists';

/** A studio by its banner, or by its name when it has none. */
defineProps<{ studio: StudioSign }>();
</script>

<template>
  <img v-if="studio.banner" :src="studio.banner" :alt="studio.name" :title="studio.name" loading="lazy" /><b v-else>{{ studio.name }}</b>
</template>
