<script setup lang="ts">
import type { Post } from '../../api/post';
import Icon from '../Icon.vue';

defineProps<{ review: NonNullable<Post['review']> }>();
</script>

<template>
  <section class="o3">
    <h2>Score</h2>
    <p class="score">{{ review.overall }}<small> out of 10</small></p>
    <ul class="bars"><li v-for="s in review.scores" :key="s.name"><span>{{ s.name }}</span><b>{{ s.score }}</b><i :style="{ width: `${s.score * 10}%` }" /></li></ul>
  </section>
  <section v-if="review.good.length || review.bad.length" class="points o4">
    <div v-if="review.good.length"><h2>Good</h2><ul><li v-for="(p, i) in review.good" :key="i"><Icon name="plus" class="good" />{{ p }}</li></ul></div>
    <div v-if="review.bad.length"><h2>Less good</h2><ul><li v-for="(p, i) in review.bad" :key="i"><Icon name="minus" class="bad" />{{ p }}</li></ul></div>
  </section>
</template>
