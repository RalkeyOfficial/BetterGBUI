<script setup lang="ts">
import { computed } from 'vue';
import Icon from '../Icon.vue';
import ProfilePart from '../member/ProfilePart.vue';
import { kindOf } from '../post/context';
import { useGuild } from './context';

/** What the leaders have not filled in yet. */
defineProps<{ /** Where all of it is changed. */ href: string }>();
const { guild, rules } = useGuild();
const empty = computed(() => [
  ...(guild.motto ? [] : ['Motto']),
  ...(guild.about.trim() ? [] : ['About']),
  ...(guild.links.length ? [] : ['Social links']),
  ...(rules.data.value?.length === 0 ? ['Rules'] : []),
  ...(guild.model === 'Studio' ? [...(guild.skills.length ? [] : ['Skills']), ...(guild.games.length ? [] : ['Games']), ...(guild.positions.length ? [] : ['Open positions'])] : []),
]);
</script>

<template>
  <ProfilePart v-if="empty.length" class="to-add" :title="`Add to your ${kindOf(guild.model)}`">
    <ul>
      <li v-for="one in empty" :key="one"><a :href="href"><Icon name="plus" />{{ one }}</a></li>
    </ul>
    <p class="muted">Only leaders see this list.</p>
  </ProfilePart>
</template>
