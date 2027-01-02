<script setup lang="ts">
import { computed } from 'vue';
import type { AiLevel, Area } from '../../../form/values';
import Icon from '../../Icon.vue';
import { AREAS } from '../parts';
import { useForm } from '../useForm';
import SegPick from './SegPick.vue';
import { useOptions } from './useOptions';

/** How much of it was made with AI, for each part. */
const { values } = useForm();
const optionsOf = useOptions('AiUsage');
const ABOUTS: Record<Area, string> = { art: 'Models, textures, icons', code: 'Scripts and programs', audio: 'Voices, music, sounds', concept: 'The idea behind it', profile: 'The text and pictures of this post' };
const LEVELS: [level: AiLevel, name: string, about: string][] = [
  ['na', 'N/A', 'not in this mod'], ['no', 'None', 'no AI'], ['mi', 'Minor', 'a little help'], ['mo', 'Moderate', 'a real part of it'], ['ma', 'Major', 'AI did most'],
];
const levelsOf = (area: Area): [string, string][] =>
  optionsOf(`[${area}]`)?.map(([value, label]) => [value, LEVELS.find(([level]) => level === value)?.[1] ?? (label || value)]) ?? LEVELS.map(([level, name]) => [level, name]);

/** The first part without an answer. */
const open = computed(() => AREAS.find(([area]) => !values.value.ai[area])?.[0]);
const isNone = computed(() => AREAS.every(([area]) => ['na', 'no'].includes(values.value.ai[area] ?? '')));
/** What is not in the mod stays that way. */
const noAi = () => AREAS.forEach(([area]) => values.value.ai[area] !== 'na' && (values.value.ai[area] = 'no'));
</script>

<template>
  <div class="add-ai-quick"><button type="button" class="btn add-more" :aria-pressed="isNone" @click="noAi"><Icon v-if="isNone" name="check" />No AI was used</button><span class="muted">or choose for each part</span></div>
  <ul class="add-asks">
    <li v-for="[area, title] in AREAS" :key="area" :data-start="area === open || undefined">
      <span><b>{{ title }}</b><small class="muted">{{ ABOUTS[area] }}</small></span>
      <SegPick :modelValue="values.ai[area] ?? ''" :label="title" :options="levelsOf(area)" @update:modelValue="values.ai[area] = $event as AiLevel" />
    </li>
  </ul>
  <p class="add-legend muted"><span v-for="[level, name, about] in LEVELS" :key="level"><b>{{ name }}</b> {{ about }}</span></p>
</template>
