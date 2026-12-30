<script setup lang="ts">
import { computed } from 'vue';
import type { Look } from '../../api/look';
import { account } from '../account';
import { titleStyle } from '../titleLook';

/** A title in the font and colours its maker chose, unless the visitor turned those off on GameBanana. */
const props = withDefaults(defineProps<{ name: string; look: Look | null; as?: string }>(), { as: 'strong' });
const style = computed(() => (account.value?.prefs.titleLooks === false ? undefined : titleStyle(props.look)));
</script>

<template>
  <component :is="as" :class="{ made: style }" :style="style">{{ name }}</component>
</template>
