<script setup lang="ts">
defineProps<{ rules: string[] }>();
</script>

<template>
  <ol class="guild-rules"><li v-for="(rule, i) in rules" :key="i">{{ rule }}</li></ol>
</template>
