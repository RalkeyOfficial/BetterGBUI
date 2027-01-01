<script setup lang="ts">
import { useId } from 'vue';

/** Whether an update is significant, which takes the post to the top of the lists. */
const chosen = defineModel<boolean>({ required: true });
const name = useId();
const CHOICES = [
  { value: true, name: 'Yes', about: 'It has something new. It goes to the top of the lists for a while.' },
  { value: false, name: 'No', about: 'A correction or a small fix. It stays where it is.' },
];
</script>

<template>
  <div class="upd-cards">
    <label v-for="choice in CHOICES" :key="choice.name"><input v-model="chosen" type="radio" :name="name" :value="choice.value" /><b>{{ choice.name }}</b><small>{{ choice.about }}</small></label>
  </div>
</template>
