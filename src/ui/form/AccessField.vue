<script setup lang="ts">
import { computed, onMounted, useTemplateRef, watch } from 'vue';
import { ACCESS, accessOf, PRIVATE, PUBLIC } from './steps';
import { useForm } from './useForm';

/** Who can see the post. Only says what GameBanana's form offers, and keeps nothing until someone chooses. */
const { copy, values, target } = useForm();
const CHOICES = [[PUBLIC, 'Everyone can see it'], [PRIVATE, 'Only I can see it for now']] as const;

const field = computed(() => {
  const part = copy.value?.parts.find(({ id }) => id === ACCESS);
  const [one, ...more] = part && !part.locked ? part.fields : [];
  return one && !more.length && CHOICES.every(([value]) => one.options.some(([other]) => other === value)) ? one : null;
});
const chosen = computed({
  get: () => accessOf(values.value, copy.value),
  set: (to) => (values.value.plain[ACCESS] = to),
});
/** Something else that GameBanana's form starts with, or that was kept and is gone. */
const isOther = computed(() => !CHOICES.some(([value]) => value === chosen.value));

const list = useTemplateRef('list');
const meet = () => target.value?.part === ACCESS && list.value?.focus();
onMounted(meet);
watch(target, meet, { flush: 'post' });
</script>

<template>
  <select v-if="field" ref="list" v-model="chosen" class="add-access" aria-label="Who can see it">
    <option v-if="isOther" :value="chosen" disabled>Choose who can see it</option>
    <option v-for="[value, name] in CHOICES" :key="value" :value="value">{{ name }}</option>
  </select>
  <p v-else-if="copy" class="add-access muted">GameBanana does not let you choose who can see it now.<template v-if="ACCESS in values.plain">{{ ' ' }}<button type="button" class="link" @click="delete values.plain[ACCESS]">Take out what you chose</button></template></p>
</template>
