<script setup lang="ts">
import { computed } from 'vue';
import Icon from '../Icon.vue';
import { STAMP_ICONS } from './stampIcons';

const props = defineProps<{ name: string }>();
const at = computed(() => STAMP_ICONS[props.name]);
</script>

<template>
  <i v-if="at" class="stamp-icon" :style="{ backgroundPosition: `${at[0]}px ${at[1]}px` }" />
  <Icon v-else name="stamp" />
</template>
