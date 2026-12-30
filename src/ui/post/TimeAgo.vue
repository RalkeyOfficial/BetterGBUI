<script setup lang="ts">
import { longAgo, moment } from '../format';

defineProps<{ at: number }>();
</script>

<template><time :title="moment(at)">{{ longAgo(at) }}</time></template>
