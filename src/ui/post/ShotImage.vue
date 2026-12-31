<script setup lang="ts">
import { ref } from 'vue';
import type { Media } from '../../api/post';

/** Give this a `:key`, as an element that is used again keeps the last picture until the next one is in. */
const props = defineProps<{ media: Media }>();

const loaded = ref(false);
const small = props.media.small && `url(${JSON.stringify(props.media.small)})`;
</script>

<template>
  <img :src="media.large" :alt="media.caption" :style="{ backgroundImage: loaded ? '' : small }" @load="loaded = true" />
</template>
