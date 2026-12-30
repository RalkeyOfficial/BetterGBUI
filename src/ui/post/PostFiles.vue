<script setup lang="ts">
import { computed, ref } from 'vue';
import Icon from '../Icon.vue';
import { usePost } from './context';
import FileRow from './FileRow.vue';

const { post } = usePost();

const FEW = 4;
const all = ref(false);
const old = ref(false);
const files = computed(() => post.files ?? []);
</script>

<template>
  <section class="card o3" data-part="files" aria-label="Files">
    <h2>Files <span v-if="files.length > 1" class="muted">{{ files.length }}</span></h2>
    <p v-if="!files.length" class="muted">There are no files{{ post.archived.length || post.mirrors.length ? ' here' : '' }}.</p>
    <ul class="files">
      <FileRow v-for="(file, i) in all ? files : files.slice(0, FEW)" :key="file.id" :file="file" :first="i === 0" />
    </ul>
    <button v-if="files.length > FEW && !all" type="button" class="more-btn" @click="all = true"><Icon name="chevron-down" />Show {{ files.length - FEW }} more {{ files.length - FEW === 1 ? 'file' : 'files' }}</button>
    <template v-if="post.archived.length">
      <button type="button" class="more-btn" :aria-expanded="old" @click="old = !old"><Icon name="archive" />Archived files <span class="muted">{{ post.archived.length }}</span></button>
      <ul v-if="old" class="files old"><FileRow v-for="file in post.archived" :key="file.id" :file="file" /></ul>
    </template>
    <template v-if="post.mirrors.length">
      <h3>Also on</h3>
      <ul><li v-for="mirror in post.mirrors" :key="mirror.url"><a class="link" :href="mirror.url" rel="noopener">{{ mirror.name }}</a><template v-if="mirror.about">, {{ mirror.about }}</template></li></ul>
    </template>
  </section>
</template>
