<script setup lang="ts">
import Icon from '../Icon.vue';
import { useMember } from './context';
import { factTitle, formHref, FORMS, LAYOUT } from './forms';
import ProfilePart from './ProfilePart.vue';

const { profile } = useMember();
// Only staff have a staff bio.
const empty = [...new Set(profile.parts)].filter((part) => FORMS[part] && part !== 'StaffProfile' && (part === 'Gsa' ? !profile.announcement : !profile.facts[part]?.length));
</script>

<template>
  <ProfilePart v-if="empty.length" class="to-add" title="Add to your profile">
    <ul>
      <li v-for="part in empty" :key="part"><a :href="formHref(FORMS[part]!, profile.id)"><Icon name="plus" />{{ factTitle(part) }}</a></li>
    </ul>
    <p class="muted">Only you see this. <a class="link" :href="formHref(LAYOUT, profile.id)">Arrange your profile</a></p>
  </ProfilePart>
</template>
