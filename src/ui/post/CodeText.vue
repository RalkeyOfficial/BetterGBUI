<script setup lang="ts">
defineProps<{ code: string; lines: number }>();
</script>

<template>
  <div class="code-text" tabindex="0" role="region" aria-label="Code">
    <pre class="line-numbers" aria-hidden="true">{{ Array.from({ length: lines }, (_, i) => i + 1).join('\n') }}</pre>
    <pre>{{ code }}</pre>
  </div>
</template>
