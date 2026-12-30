<script setup lang="ts">
import type { Folder } from '../../api/post';

defineProps<{ folder: Folder }>();
</script>

<template>
  <ul>
    <li v-for="inside in folder.folders" :key="inside.name"><details><summary>{{ inside.name }}</summary><FolderTree :folder="inside" /></details></li>
    <li v-for="(file, i) in folder.files" :key="i">{{ file }}</li>
  </ul>
</template>
