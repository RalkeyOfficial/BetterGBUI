<script setup lang="ts">
import { guildFeed } from '../../api/guildLists';
import { keys } from '../../queries/keys';
import EntryList from '../browse/EntryList.vue';
import { useList } from '../browse/useList';
import { useGuild } from './context';

const { guild } = useGuild();
const list = useList(() => [...keys.guild('Studio', guild.id), 'feed'], () => guildFeed(guild.id));
</script>

<template>
  <EntryList :list="list" with-game><p class="nothing">No submissions yet.</p></EntryList>
</template>
