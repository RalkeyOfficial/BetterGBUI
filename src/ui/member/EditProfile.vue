<script setup lang="ts">
import { viewHref } from '../../mode';
import Icon from '../Icon.vue';
import MenuButton from '../MenuButton.vue';
import { useMember } from './context';
import { formHref, FORMS, LAYOUT } from './forms';

const { id } = useMember().profile;
const forms = [
  { name: 'Name, email and avatar', icon: 'user', form: 'identity' },
  { name: 'About you', icon: 'file-text', form: FORMS.Bio! },
  { name: 'Announcement on your posts', icon: 'megaphone', form: FORMS.Gsa! },
  { name: 'Arrange your profile', icon: 'list', form: LAYOUT },
  { name: 'Custom profile style', icon: 'paintbrush', form: 'uberstyle' },
] as const;
</script>

<template>
  <MenuButton label="Edit profile" fixed>
    <template #button><Icon name="pencil" /><span>Edit profile</span><Icon name="chevron-down" /></template>
    <a v-for="one in forms" :key="one.form" :href="formHref(one.form, id)"><Icon :name="one.icon" />{{ one.name }}</a>
    <hr />
    <a :href="viewHref({ name: 'settings', section: 'profile' })"><Icon name="settings" />Everything about your profile</a>
  </MenuButton>
</template>
