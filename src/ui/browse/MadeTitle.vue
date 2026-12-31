<script setup lang="ts">
import { computed, inject } from 'vue';
import type { Look } from '../../api/look';
import { GROUND } from '../../style/worn';
import { account } from '../account';
import { titleStyle } from '../titleLook';

/** A title in the font and colours its maker chose, unless the visitor turned those off on GameBanana. */
const props = withDefaults(defineProps<{ name: string; look: Look | null; as?: string }>(), { as: 'strong' });
const ground = inject(GROUND, null);
const style = computed(() => (account.value?.prefs.titleLooks === false ? undefined : titleStyle(props.look, ground?.value)));
</script>

<template>
  <component :is="as" :class="{ made: style }" :style="style">{{ name }}</component>
</template>
