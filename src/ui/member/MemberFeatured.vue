<script setup lang="ts">
import { featuredList, unsigned } from '../../api/lists';
import { keys } from '../../queries/keys';
import EntryList from '../browse/EntryList.vue';
import { useList } from '../browse/useList';
import { useMember } from './context';

const { profile } = useMember();
const list = useList(() => [...keys.member(profile.id), 'featured'], () => unsigned(featuredList({ member: profile.id })));
</script>

<template>
  <section class="part">
    <h2 class="sr">Featured</h2>
    <EntryList :list="list" with-game added awards><p class="nothing">Nothing of {{ profile.own ? 'yours' : profile.name }} has been featured yet.</p></EntryList>
  </section>
</template>
