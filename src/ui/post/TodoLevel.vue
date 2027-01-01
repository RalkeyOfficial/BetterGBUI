<script setup lang="ts">
import { computed } from 'vue';
import { PRIORITIES } from '../../api/logs';
import Choices from '../browse/Choices.vue';

const level = defineModel<number>({ required: true });
const chosen = computed({ get: () => String(level.value), set: (value) => (level.value = Number(value)) });
const options = PRIORITIES.map((name, i) => ({ value: String(i + 1), name }));
</script>

<template>
  <Choices v-model="chosen" class="todo-levels" label="Priority" :options="options" />
</template>
