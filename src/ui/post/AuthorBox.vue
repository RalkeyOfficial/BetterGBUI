<script setup lang="ts">
import AuthorActions from './AuthorActions.vue';
import { authorWord, usePost } from './context';
import MemberFace from './MemberFace.vue';
import MemberName from './MemberName.vue';

const { post } = usePost();
</script>

<template>
  <section v-if="post.by" class="o6">
    <h2>{{ authorWord(post.model) }}</h2>
    <component :is="post.by.url ? 'a' : 'div'" class="author" :href="post.by.url || undefined">
      <MemberFace :who="post.by" large />
      <span><MemberName :who="post.by" /><small v-if="post.by.title">{{ post.by.title }}</small></span>
    </component>
    <p v-if="post.made === false" class="muted">Shared this, but did not make it.</p>
    <AuthorActions v-if="post.by.id && !post.own" />
    <p v-if="post.donate.length" class="donate"><span class="muted">Donate:</span> <template v-for="(way, i) in post.donate" :key="i"><template v-if="i">, </template><a v-if="way.url" class="link" :href="way.url" rel="noopener">{{ way.name }}</a><template v-else>{{ way.name }} ({{ way.value }})</template></template></p>
  </section>
  <section v-if="post.studio" class="studio o6">
    <h2>Studio</h2>
    <a :href="post.studio.url || undefined"><img v-if="post.studio.banner" :src="post.studio.banner" alt="" loading="lazy" /><b>{{ post.studio.name }}</b></a>
    <p v-if="post.studios.length" class="muted">With <template v-for="(s, i) in post.studios" :key="i"><template v-if="i">, </template><a :href="s.url || undefined">{{ s.name }}</a></template></p>
  </section>
</template>
