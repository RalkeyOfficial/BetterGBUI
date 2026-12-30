<script setup lang="ts">
import { ORIGIN } from '../../origin';
import { usePost } from './context';

const { post } = usePost();

const siteOf = (url: string) => {
  const { hostname, origin } = new URL(url);
  return origin === ORIGIN || hostname === 'gamebanana.com' ? 'GameBanana' : hostname.replace(/^www\./, '');
};
</script>

<template>
  <section v-if="post.needs.length" class="o3">
    <h2>You also need</h2>
    <ul class="needs">
      <li v-for="(need, i) in post.needs" :key="i">
        <a v-if="need.url" class="link" :href="need.url" rel="noopener">{{ need.name }}</a><span v-else>{{ need.name }}</span>
        <span v-if="need.note" class="label-chip">{{ need.note }}</span><span v-if="need.kind" class="label-chip">{{ need.kind }}</span>
        <span v-if="need.url" class="where">{{ siteOf(need.url) }}</span>
      </li>
    </ul>
  </section>
  <section v-if="post.wishes.length" class="o3">
    <h2>{{ post.model === 'Jam' ? 'Rules for entries' : 'What the requester wants' }}</h2>
    <ul class="dotted"><li v-for="(wish, i) in post.wishes" :key="i">{{ wish }}</li></ul>
  </section>
</template>
