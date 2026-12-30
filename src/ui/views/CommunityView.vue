<script setup lang="ts">
import type { View } from "../../mode";
defineProps<{ view: View }>();
const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();
emit("ready");
</script>
<template><h1 data-focus tabindex="-1">CommunityView</h1></template>
