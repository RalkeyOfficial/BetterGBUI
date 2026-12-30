<script setup lang="ts">
import Icon from '../Icon.vue';

defineProps<{ label: string }>();
const text = defineModel<string>({ required: true });
</script>

<template>
  <div class="find">
    <Icon name="search" />
    <input v-model="text" type="search" :placeholder="label" :aria-label="label" autocomplete="off" />
  </div>
</template>

<style>
.find {
  position: relative;
}

.find > .icon {
  position: absolute;
  top: 10px;
  left: 12px;
  color: var(--muted);
  pointer-events: none;
}

.find input {
  width: 100%;
  height: 40px;
  padding: 0 12px 0 42px;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--raised);
  color: inherit;
  font: inherit;
}

.find input::placeholder {
  color: var(--muted);
  opacity: 1;
}
</style>
