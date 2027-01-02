<script setup lang="ts">
import { computed } from 'vue';
import Icon from '../../Icon.vue';
import { KNOWN_RATINGS } from '../parts';
import { useForm } from '../useForm';
import { useOptions } from './useOptions';

/** What is in the mod that someone may not want to see. */
const { values } = useForm();
const optionsOf = useOptions('ContentRatings');
const ratings = computed(() => optionsOf('[]') ?? KNOWN_RATINGS);

function turnNone(): void {
  values.value.unrated = !values.value.unrated;
  if (values.value.unrated) values.value.ratings = [];
}
function turn(rating: string): void {
  const { ratings } = values.value;
  values.value.ratings = ratings.includes(rating) ? ratings.filter((one) => one !== rating) : [...ratings, rating];
  values.value.unrated = false;
}
</script>

<template>
  <div class="upd-chips">
    <button type="button" :aria-pressed="values.unrated" @click="turnNone"><Icon v-if="values.unrated" name="check" />None of these</button>
    <button v-for="[value, name] in ratings" :key="value" type="button" :aria-pressed="values.ratings.includes(value)" @click="turn(value)"><Icon v-if="values.ratings.includes(value)" name="check" />{{ name }}</button>
  </div>
</template>
