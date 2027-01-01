<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query';
import { ref } from 'vue';
import { apiGet } from '../../api/client';
import { gb } from '../../origin';
import { queryClient } from '../../queries/client';
import { keys } from '../../queries/keys';
import type { Account } from '../../session';
import { markSeen } from '../account';
import Icon from '../Icon.vue';
import MenuButton from '../MenuButton.vue';
import BellList from './BellList.vue';

const props = defineProps<{ account: Account }>();

const opened = ref(false);
/** As many as the page with reminders lists. An extra, so without an answer there is no number. */
const { data: reminders } = useQuery(
  () => ({
    queryKey: [...keys.menu('reminders'), props.account.id],
    queryFn: async () => (await apiGet<{ _aWithheldSubmissions?: unknown[] }>(`Member/${props.account.id}/Reminders`))._aWithheldSubmissions?.length ?? 0,
    enabled: opened.value,
  }),
  queryClient,
);
</script>

<template>
  <MenuButton label="Notifications" icon="bell" icon-only :dot="account.unseen.notifications || account.unseen.activity ? 'new' : undefined" dot-label="new" @open="opened = true">
    <BellList :member="account.id" />
    <hr />
    <a :href="gb(`/members/reminders/${account.id}`)"><Icon name="clock" />Reminders<span v-if="reminders" class="count">{{ reminders }}</span></a>
    <a
      :href="gb('/activity')"
      @click="markSeen('activity', 'Member/Activity/MarkAsSeen')"
      @auxclick.middle="markSeen('activity', 'Member/Activity/MarkAsSeen')"
    >
      <Icon name="activity" />Activity feed
      <span v-if="account.unseen.activity" class="tag">New</span>
    </a>
  </MenuButton>
</template>

<style>
.note {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
}

.note > a {
  flex: 1;
}

.note strong {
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

.note em {
  margin-left: 6px;
  color: var(--danger);
  font-size: 13px;
  font-style: normal;
}

.note time {
  white-space: nowrap;
}

.note time::before,
.note small span::before {
  content: '· ';
}

.note .extra {
  display: flex;
  flex-wrap: wrap;
  gap: 0 14px;
  width: 100%;
  padding: 0 10px 6px;
}

.panel .extra a {
  width: auto;
  min-height: 26px;
  padding: 2px 0;
  color: var(--accent);
  font-size: 13px;
}

.panel .extra a:hover {
  background: none;
  text-decoration: underline;
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.panel-head button,
.panel > .older {
  padding: 5px 10px;
  border-radius: 4px;
  color: var(--accent);
  font-size: 14px;
}
</style>
