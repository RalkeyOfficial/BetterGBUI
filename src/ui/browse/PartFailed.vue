<script setup lang="ts">
defineProps<{ what: string }>();
defineEmits<{ retry: [] }>();
</script>

<template>
  <p class="nothing" role="alert">{{ what }} could not be loaded. <button type="button" class="link" @click="$emit('retry')">Try again</button></p>
</template>
