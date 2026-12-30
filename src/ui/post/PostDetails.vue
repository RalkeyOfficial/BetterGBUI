<script setup lang="ts">
import { computed } from 'vue';
import { viewHref } from '../../mode';
import { plainText } from '../../nav/html';
import { usePost } from './context';
import RichText from './RichText.vue';
import TimeAgo from './TimeAgo.vue';

const { post } = usePost();

const DAY = 86_400;
const day = (time: number) => new Date(time * 1000).toLocaleDateString('en', { dateStyle: 'long' });
/** Only when it says more than the date of the last update does. */
const edited = computed(() => post.modified - Math.max(post.added, post.updated) > DAY);
const license = computed(() => {
  const free = /licenses\/([\w-]+)\/([\d.]+)/.exec(post.license);
  if (free) return `CC ${free[1]!.toUpperCase()} ${free[2]}`;
  const said = plainText(post.license);
  return said.length > 60 ? 'Written by the author' : said || 'See the terms';
});
const searchFor = (term: string) => `${viewHref({ name: 'search' })}?_sSearchString=${encodeURIComponent(term)}&_csvFields=attribs`;
const something = computed(
  () => post.categories.length || post.tags.length || post.relations.length || post.progress !== null || post.lastVote || post.deadline || edited.value || post.ported || post.ai !== undefined || post.license,
);
</script>

<template>
  <section v-if="something" class="o7">
    <h2>Details</h2>
    <dl>
      <template v-if="post.categories.length"><dt>Category</dt><dd><span><template v-for="(c, i) in post.categories" :key="i"><template v-if="i">, </template><a class="plain" :href="c.url || undefined">{{ c.name }}</a></template></span></dd></template>
      <template v-if="post.tags.length"><dt>Tags</dt><dd><a v-for="tag in post.tags" :key="tag.name" class="label-chip" :href="searchFor(tag.term)">{{ tag.name }}</a></dd></template>
      <template v-for="r in post.relations" :key="r.what"><dt>{{ r.what }}</dt><dd><a class="plain" :href="r.url || undefined">{{ r.name }}</a></dd></template>
      <template v-if="post.progress !== null"><dt>Progress</dt><dd>{{ post.progress }}%<span class="meter"><i :style="{ width: `${post.progress}%` }" /></span></dd></template>
      <template v-if="post.lastVote"><dt>Last day to vote</dt><dd>{{ post.lastVote }}</dd></template>
      <template v-if="post.deadline"><dt>Deadline</dt><dd>{{ day(post.deadline) }}</dd></template>
      <template v-if="edited"><dt>Page edited</dt><dd><TimeAgo :at="post.modified" /></dd></template>
      <template v-if="post.ported"><dt>Ported</dt><dd>From another game</dd></template>
      <template v-if="post.ai !== undefined"><dt>Use of AI</dt><dd><span v-if="!post.ai" class="muted">Not stated</span><template v-else-if="!post.ai.length">None</template><span v-for="use in post.ai ?? []" :key="use" class="label-chip">{{ use }}</span></dd></template>
      <template v-if="post.license"><dt>License</dt><dd><a class="link" :href="viewHref({ name: 'post', model: post.model, id: post.id, tab: 'license' })">{{ license }}</a></dd></template>
    </dl>
  </section>
  <section v-if="post.notes" class="o7"><h2>Notes on how it was made</h2><RichText :html="post.notes" /></section>
</template>
