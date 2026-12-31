<script setup lang="ts">
import { apiGet } from '../../api/client';
import type { Conversation, Records } from '../../api/types';
import { keys } from '../../queries/keys';
import { openOriginal } from '../account';
import { useLoad } from '../browse/useLoad';
import MenuError from './MenuError.vue';

const props = defineProps<{ member: number | null }>();

const { data: conversations, failed } = useLoad(
  async (signal) => (await apiGet<Records<Conversation>>('DirectMessages', { signal }))._aRecords.filter((record) => record._idRow && record._sSubject),
  () => [...keys.menu('messages'), props.member],
  undefined,
  true,
);
const names = (conversation: Conversation) => (conversation._aParticipants ?? []).map((member) => member._sName).join(', ');
</script>

<template>
  <p v-if="!conversations && !failed" class="panel-text">Loading messages...</p>
  <MenuError v-else-if="!conversations" what="Messages" />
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
</template>
