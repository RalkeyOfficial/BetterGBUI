<script setup lang="ts">
import { leaveOriginal, withoutOriginal } from '../mode';

defineProps<{ failed: boolean }>();

function goBack() {
  leaveOriginal(sessionStorage);
  const href = withoutOriginal(location.href);
  if (href === location.href) location.reload();
  else location.replace(href);
}
</script>

<template>
  <aside class="original">
    <p v-if="failed">BetterGBUI could not show this page, so this is GameBanana's own version.</p>
    <button type="button" @click="goBack">Back to BetterGBUI</button>
  </aside>
</template>

<style scoped>
.original {
  position: fixed;
  bottom: 16px;
  left: 16px;
  z-index: 99999;
  display: grid;
  gap: 8px;
  max-width: 300px;
  padding: 8px;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--bg);
}

p {
  padding: 4px 8px 0;
}

button {
  padding: 6px 12px;
  border-radius: var(--radius);
  background: var(--raised);
}
</style>
