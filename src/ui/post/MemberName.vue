<script setup lang="ts">
import { computed } from 'vue';
import type { Member } from '../../api/people';
import { account } from '../account';

const props = defineProps<{ who: Member }>();

const picture = computed(() => (account.value?.prefs.namePictures !== false && props.who.namePicture) || '');
</script>

<template>
  <img v-if="picture" class="name-picture" :src="picture" :alt="who.name" :title="who.name" loading="lazy" />
  <b v-else>{{ who.name }}</b>
</template>
