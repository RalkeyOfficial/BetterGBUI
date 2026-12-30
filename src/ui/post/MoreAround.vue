<script setup lang="ts">
import { useTemplateRef } from 'vue';
import { moreAround } from '../../api/postLists';
import { usePost } from './context';
import MoreOf from './MoreOf.vue';
import { useNear } from './useNear';

const { post } = usePost();
const near = useNear(useTemplateRef<HTMLElement>('mark'));
const parts = moreAround(post);
</script>

<template>
  <div ref="mark" class="near-mark" />
  <template v-if="near"><MoreOf v-for="part in parts" :key="part.title" :part="part" /></template>
</template>
