<script setup lang="ts">
import { ref } from 'vue';

defineProps<{ src: string; tall?: boolean }>();
const broken = ref(false);
</script>

<template>
  <img v-if="src && !broken" class="artwork" :class="{ tall }" :src="src" alt="" @error="broken = true" />
</template>
