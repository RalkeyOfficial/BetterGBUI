<script setup lang="ts">
import { computed } from 'vue';
import Icon from '../Icon.vue';
import { type PartKey, PARTS } from './parts';
import { useForm } from './useForm';

/** A piece of the preview, which opens the parts it shows. Without anything in it, it says what could be there. */
const props = defineProps<{ parts: PartKey[]; name: string; /** There is something to show. */ has: boolean; /** In the lines at the top. */ slim?: boolean; /** How much room it takes while it is empty. */ room?: 'big' | 'mid' }>();
const emit = defineEmits<{ edit: [parts: PartKey[]] }>();
const { open } = useForm();
const needs = computed(() => props.parts.some((part) => open.value.includes(part)));
const about = computed(() => PARTS[props.parts[0]!].about.split('. ')[0]!.replace(/\.$/, ''));
</script>

<template>
  <div class="add-slot" :class="[room, { slim, needs, empty: !has }]">
    <div v-if="has && $slots.behind" inert class="add-behind"><slot name="behind" /></div>
    <button type="button" :data-parts="parts.join(' ')" @click="emit('edit', parts)">
      <template v-if="has"><span class="sr">Change {{ name }}<template v-if="$slots.default">: </template></span><slot /><span class="add-pen"><Icon name="pencil" /></span></template>
      <template v-else><Icon name="plus" /><span><b>{{ name }}</b><small>{{ about }}</small></span></template>
    </button>
  </div>
</template>
