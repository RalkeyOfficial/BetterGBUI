<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue';
import Icon from '../Icon.vue';
import { postHtml } from '../safeHtml';
import { usePost } from './context';
import RichText from './RichText.vue';

const { post } = usePost();

/** From here on, a text would push the comments too far down. */
const LONG = { characters: 1500, pictures: 2 };
const made = computed(() => postHtml(post.text));
const long = computed(() => made.value.length > LONG.characters || made.value.pictures > LONG.pictures);
const open = ref(false);
const root = useTemplateRef('root');
const contents = computed(() => {
  const { heads } = made.value;
  const top = Math.min(...heads.map((h) => h.level));
  return post.contents ? heads.filter((h) => h.level === top) : [];
});
const there = computed(() => made.value.html.trim() || post.about);

async function jump(id: string): Promise<void> {
  open.value = true;
  await nextTick();
  root.value?.querySelector(`#${id}`)?.scrollIntoView();
}

async function fold(): Promise<void> {
  open.value = !open.value;
  if (open.value) return;
  await nextTick();
  // The text that was being read is gone, so go back to where it starts.
  if (root.value && root.value.getBoundingClientRect().top < 0) root.value.scrollIntoView();
}
</script>

<template>
  <section v-if="there" ref="root" class="o4">
    <h2>{{ post.model === 'Mod' ? 'About this mod' : 'Description' }}</h2>
    <p v-if="post.about" class="lead">{{ post.about }}</p>
    <nav v-if="contents.length > 1" class="contents" aria-label="Contents">
      <ol><li v-for="head in contents" :key="head.id"><button type="button" @click="jump(head.id)">{{ head.name }}</button></li></ol>
    </nav>
    <p v-else-if="post.own && post.contents && !made.heads.length" class="muted">You turned on a table of contents, but this text has no headings.</p>
    <div class="fold" :class="{ shut: long && !open }"><RichText :html="post.text" anchors /></div>
    <button v-if="long" type="button" class="more-btn" :aria-expanded="open" @click="fold"><Icon :name="open ? 'minus' : 'chevron-down'" />Show {{ open ? 'less' : 'more' }}</button>
  </section>
</template>
