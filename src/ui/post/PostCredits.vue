<script setup lang="ts">
import { computed, ref } from 'vue';
import Icon from '../Icon.vue';
import { usePost } from './context';
import MemberName from './MemberName.vue';

const { post } = usePost();

const FEW = 6;
const all = ref(false);
const total = computed(() => post.credits.reduce((sum, group) => sum + group.people.length, 0));
const groups = computed(() => {
  let left = all.value ? Infinity : FEW;
  return post.credits.flatMap((group) => {
    const people = group.people.slice(0, left);
    left -= people.length;
    return people.length ? [{ ...group, people }] : [];
  });
});
</script>

<template>
  <section v-if="total" class="credits o6">
    <h2>Credits</h2>
    <template v-for="(group, g) in groups" :key="g">
      <h3>{{ group.name }}</h3>
      <ul>
        <li v-for="(who, i) in group.people" :key="i"><a v-if="who.url" :href="who.url" rel="noopener"><MemberName :who="who" /></a><MemberName v-else :who="who" /><small v-if="who.role">{{ who.role }}</small></li>
      </ul>
    </template>
    <button v-if="total > FEW && !all" type="button" class="more-btn" @click="all = true"><Icon name="chevron-down" />Show all {{ total }}</button>
  </section>
</template>
