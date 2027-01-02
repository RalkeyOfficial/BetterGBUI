<script setup lang="ts">
import { useForm } from '../useForm';
import CardPick from './CardPick.vue';
import { useHelp } from './useHelp';

/** Whether it has parts from another game. */
const { values } = useForm();
const help = useHelp();
const ANSWERS = [
  { value: 'no' as const, title: 'No', about: 'It is original, or made from this game' },
  { value: 'yes' as const, title: 'Yes', about: 'All or part of it is from another game' },
];
</script>

<template>
  <CardPick v-model="values.port" v-bind="help" label="Is this a port?" :options="ANSWERS" />
</template>
