<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue';
import { isFirst } from '../../firstClick';
import Icon from '../../Icon.vue';
import { useForm } from '../useForm';
import { useOptions } from './useOptions';
import { useTyping } from './useTyping';

/** Studios that helped. GameBanana has thousands, so only what someone looks for is on the page. */
const { values, opening } = useForm();
const optionsOf = useOptions('ContributingStudios');
const all = computed(() => optionsOf('[]'));
const names = computed(() => new Map(all.value));
const nameOf = (id: string) => names.value.get(id) || (all.value ? `Studio ${id}, which is no longer there` : `Studio ${id}`);

const MOST = 12;
const text = ref('');
const { asked, type } = useTyping(150);
const plain = (name: string) => name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
/** Those that begin with it come first. */
const found = computed(() => {
  const part = plain(asked.value);
  if (!part) return [];
  const fits = (all.value ?? []).map(([id, name]) => ({ id, name, at: ` ${plain(name)}`.indexOf(part) })).filter(({ id, at }) => at >= 0 && !values.value.helpers.includes(id));
  return fits.sort((a, b) => Number(a.at > 1) - Number(b.at > 1) || a.name.localeCompare(b.name));
});

const chosen = useTemplateRef('chosen');
const input = useTemplateRef('input');
function add(id: string): void {
  values.value.helpers = [...values.value.helpers, id];
  text.value = '';
  type('');
  input.value!.focus();
}
async function takeOut(id: string, at: number): Promise<void> {
  values.value.helpers = values.value.helpers.filter((one) => one !== id);
  await nextTick();
  const left = chosen.value?.querySelectorAll('button') ?? [];
  (left[Math.min(at, left.length - 1)] ?? input.value!).focus();
}
</script>

<template>
  <div v-if="values.helpers.length" ref="chosen" class="upd-chips add-helpers" role="group" aria-label="Chosen studios">
    <button v-for="(id, i) in values.helpers" :key="id" type="button" aria-pressed="true" :aria-label="`Remove ${nameOf(id)}`" @click="isFirst($event) && takeOut(id, i)">{{ nameOf(id) }}<Icon name="x" /></button>
  </div>
  <div class="add-find">
    <Icon name="search" />
    <input ref="input" v-model="text" type="search" autocomplete="off" spellcheck="false" placeholder="Search for a studio" aria-label="Search for a studio" @input="type(text)" />
  </div>
  <div v-if="found.length" class="upd-chips add-found" role="group" aria-label="Studios found">
    <button v-for="{ id, name } in found.slice(0, MOST)" :key="id" type="button" @click="add(id)"><Icon name="plus" />{{ name }}</button>
  </div>
  <p role="status" class="muted add-found">
    <template v-if="!asked" />
    <template v-else-if="!all">{{ opening.is === 'loading' ? 'The studios are still being loaded.' : "The studios come with GameBanana's form, which is not there now." }}</template>
    <template v-else-if="!found.length">No studio with this name.</template>
    <template v-else-if="found.length > MOST">And {{ found.length - MOST }} more. Type more of the name to find yours.</template>
    <template v-else>{{ found.length === 1 ? 'One studio' : `${found.length} studios` }} found.</template>
  </p>
</template>
