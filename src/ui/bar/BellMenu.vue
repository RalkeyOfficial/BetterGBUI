<script setup lang="ts">
import { computed, ref } from 'vue';
import { apiGet, apiPatch } from '../../api/client';
import type { Notification, Records } from '../../api/types';
import { plainText } from '../../nav/html';
import { gb } from '../../origin';
import type { Account } from '../../session';
import { forgetDot, markSeen } from '../account';
import MenuButton from '../MenuButton.vue';
import MenuError from './MenuError.vue';

interface Row {
  name: string;
  href: string;
  sentences: string[];
  seen: boolean;
  ids: number[];
}

defineProps<{ account: Account }>();

const rows = ref<Row[] | 'loading' | 'failed'>('loading');
const unseen = computed(() => Array.isArray(rows.value) && rows.value.some((row) => !row.seen));

const toRow = (record: Notification): Row => ({
  name: record._aFocus._sName,
  href: gb(record._aFocus._sProfileUrl),
  sentences: (record._aNotifications ?? []).map((n) => plainText(n._sSentence)).filter(Boolean),
  seen: record._bIsSeen ?? true,
  ids: record._aRowIds ?? [],
});

async function load() {
  if (!Array.isArray(rows.value)) rows.value = 'loading';
  rows.value = await apiGet<Records<Notification>>('Member/PersonalNotifications')
    .then((answer) => answer._aRecords.filter((record) => record._aFocus?._sProfileUrl).map(toRow))
    .catch(() => 'failed' as const);
}

function mark(marked: Row[], path: string, body?: object) {
  for (const row of marked) row.seen = true;
  apiPatch(path, body).catch(() => {});
  if (!unseen.value) forgetDot('notifications');
}

const markOne = (row: Row) => mark([row], 'Member/PersonalNotifications/MarkAsSeen', { _aRowIds: row.ids });
const markAll = () => mark(rows.value as Row[], 'Member/PersonalNotifications/MarkAllAsSeen');
</script>

<template>
  <MenuButton label="Notifications" icon="bell" icon-only :dot="account.unseen.notifications || account.unseen.activity ? 'new' : undefined" dot-label="new" @open="load">
    <p v-if="rows === 'loading'" class="panel-text">Loading notifications...</p>
    <MenuError v-else-if="rows === 'failed'" what="Notifications" />
    <p v-else-if="!rows.length" class="panel-text">No notifications.</p>
    <template v-else>
      <button v-if="unseen" type="button" class="mark-all" @click="markAll">Mark all as seen</button>
      <ul aria-label="Latest notifications">
        <li v-for="(row, index) in rows" :key="index" class="note" :class="{ unseen: !row.seen }">
          <a :href="row.href">
            <span>
              <strong>{{ row.name }}</strong>
              <small v-for="(sentence, i) in row.sentences" :key="i">{{ sentence }}</small>
            </span>
          </a>
          <button v-if="!row.seen" type="button" :aria-label="`Mark &quot;${row.name}&quot; as seen`" title="Mark as seen" @click="markOne(row)">New</button>
        </li>
      </ul>
    </template>
    <hr />
    <a :href="gb(`/members/reminders/${account.id}`)">Reminders</a>
    <a
      :href="gb('/activity')"
      @click="markSeen('activity', 'Member/Activity/MarkAsSeen')"
      @auxclick.middle="markSeen('activity', 'Member/Activity/MarkAsSeen')"
    >
      Activity feed
      <span v-if="account.unseen.activity" class="tag">New</span>
    </a>
  </MenuButton>
</template>

<style>
.note {
  display: flex;
  align-items: center;
}

.note a {
  flex: 1;
}

.note strong {
  display: block;
  font-weight: 400;
}

.note.unseen strong {
  font-weight: 600;
}

.panel small {
  display: block;
  color: var(--muted);
  font-size: 13px;
}

.panel .note > button {
  flex: none;
  width: auto;
}

.panel .note > button,
.tag {
  color: var(--accent);
  font-size: 13px;
}

.tag {
  margin-left: auto;
}

.panel > .mark-all {
  color: var(--muted);
  font-size: 14px;
}
</style>
