<script setup lang="ts">
import { featuredList } from '../../api/lists';
import { keys } from '../../queries/keys';
import EntryList from '../browse/EntryList.vue';
import { useList } from '../browse/useList';
import { useGuild } from './context';

const { guild } = useGuild();
const list = useList(() => [...keys.guild('Studio', guild.id), 'featured'], () => featuredList({ studio: guild.id }));
const { items } = list;
</script>

<template>
  <section class="part">
    <h2 class="sr">Featured</h2>
    <p v-if="items.length" class="about-list muted">Posts that were featured on the GameBanana homepage.</p>
    <EntryList :list="list" with-game added awards><p class="nothing">Nothing has been featured yet.</p></EntryList>
  </section>
</template>
