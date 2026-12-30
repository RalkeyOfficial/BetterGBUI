<script setup lang="ts">
import { ref } from 'vue';
import type { Comment } from '../../api/comments';
import CommentStampers from './CommentStampers.vue';
import StampIcon from './StampIcon.vue';

defineProps<{ comment: Comment }>();

const open = ref(false);
</script>

<template>
  <button type="button" class="stamps" :aria-expanded="open" title="Show who placed these" @click="open = !open">
    <span v-for="stamp in comment.stamps" :key="stamp.name" :class="stamp.category"><StampIcon :name="stamp.name" />{{ stamp.name }} <b>{{ stamp.count }}</b></span>
  </button>
  <CommentStampers v-if="open" :id="comment.key" />
</template>
