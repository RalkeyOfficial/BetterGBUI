<script setup lang="ts">
import { computed } from 'vue';
import ReplyList from '../browse/ReplyList.vue';
import { useMember } from './context';
import { sectionChips } from './sectionChips';

const { profile, counts } = useMember();
const models = computed(() => sectionChips(profile.id, counts.value).map((chip) => chip.model));
</script>

<template>
  <section class="part">
    <h2 class="sr">Discussions</h2>
    <p class="about-list muted">The latest comments on what {{ profile.own ? 'you' : profile.name }} posted.</p>
    <ReplyList :models="models" :member="profile.id" />
  </section>
</template>
