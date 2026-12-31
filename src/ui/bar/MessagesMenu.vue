<script setup lang="ts">
import { gb } from '../../origin';
import type { Account } from '../../session';
import { markSeen } from '../account';
import MenuButton from '../MenuButton.vue';
import MessagesList from './MessagesList.vue';

defineProps<{ account: Account }>();

const seen = () => markSeen('messages', 'Member/Navigator/MarkAsSeen', { _sPane: 'Messages' });
</script>

<template>
  <MenuButton label="Messages" icon="mail" icon-only :dot="account.unseen.messages ? 'new' : undefined" dot-label="new" @open="seen">
    <p class="panel-title">Messages</p>
    <MessagesList :member="account.id" />
    <hr />
    <a :href="gb(`/members/messages/${account.id}`)">Profile messages</a>
    <a :href="gb(`/members/submissions/posts/${account.id}`)">Posts</a>
    <a :href="gb('/pms')">Legacy PMs</a>
  </MenuButton>
</template>
