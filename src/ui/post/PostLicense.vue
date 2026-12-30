<script setup lang="ts">
import { computed } from 'vue';
import Icon from '../Icon.vue';
import type { IconName } from '../icons';
import { usePost } from './context';
import RichText from './RichText.vue';

const { post } = usePost();
const parts = computed(() =>
  (
    [
      ['You are free to', post.terms.yes, 'circle-check', 'good'],
      ['Ask first if you want to', post.terms.ask, 'circle-help', 'warn'],
      ['You may not', post.terms.no, 'circle-x', 'bad'],
    ] as [string, string[], IconName, string][]
  ).filter(([, rules]) => rules.length),
);
</script>

<template>
  <div class="terms log-page">
    <section v-for="[title, rules, icon, tone] in parts" :key="title">
      <h2 :class="tone">{{ title }}</h2>
      <ul><li v-for="(rule, i) in rules" :key="i"><Icon :name="icon" :class="tone" />{{ rule }}</li></ul>
    </section>
    <section>
      <h2>License</h2>
      <RichText v-if="post.license" :html="post.license" />
      <p class="muted">{{ post.license ? 'By downloading you agree to these terms.' : 'The author gave no license.' }}</p>
    </section>
  </div>
</template>
