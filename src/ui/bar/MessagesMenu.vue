<script setup lang="ts">
import { ref } from 'vue';
import { apiGet } from '../../api/client';
import type { Conversation, Records } from '../../api/types';
import { gb } from '../../origin';
import type { Account } from '../../session';
import { markSeen, openOriginal } from '../account';
import MenuButton from '../MenuButton.vue';
import MenuError from './MenuError.vue';

defineProps<{ account: Account }>();

const conversations = ref<Conversation[] | 'loading' | 'failed'>('loading');

const names = (conversation: Conversation) =>
  (conversation._aParticipants ?? []).map((member) => member._sName).join(', ');

async function load() {
  markSeen('messages', 'Member/Navigator/MarkAsSeen', { _sPane: 'Messages' });
  if (!Array.isArray(conversations.value)) conversations.value = 'loading';
  conversations.value = await apiGet<Records<Conversation>>('DirectMessages')
    .then((answer) => answer._aRecords.filter((record) => record._idRow && record._sSubject))
    .catch(() => 'failed' as const);
}
</script>

<template>
  <MenuButton label="Messages" icon="mail" icon-only :dot="account.unseen.messages ? 'new' : undefined" dot-label="new" @open="load">
    <p class="panel-title">Messages</p>
    <p v-if="conversations === 'loading'" class="panel-text">Loading messages...</p>
    <MenuError v-else-if="conversations === 'failed'" what="Messages" />
    <template v-else>
      <!-- Conversations only exist inside GameBanana's own menu, so they open its page. -->
      <ul v-if="conversations.length" aria-label="Conversations">
        <li v-for="conversation in conversations" :key="conversation._idRow">
          <button type="button" @click="openOriginal">
            <span>
              {{ conversation._sSubject }}
              <small>{{ names(conversation) }}</small>
            </span>
            <span v-if="conversation._bIsSeen === false" class="tag">New</span>
          </button>
        </li>
      </ul>
      <p v-else class="panel-text">No messages.</p>
      <button type="button" @click="openOriginal">New message</button>
      <p class="panel-text">Conversations open on GameBanana's original page, in its Messages menu.</p>
    </template>
    <hr />
    <a :href="gb(`/members/messages/${account.id}`)">Profile messages</a>
    <a :href="gb(`/members/submissions/posts/${account.id}`)">Posts</a>
    <a :href="gb('/pms')">Legacy PMs</a>
  </MenuButton>
</template>
