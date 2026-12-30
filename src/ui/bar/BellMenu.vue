<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue';
import { apiGet, apiPatch } from '../../api/client';
import type { Notification, Records } from '../../api/types';
import { plainText } from '../../nav/html';
import type { NavLink } from '../../nav/links';
import { gb } from '../../origin';
import { type Account, withheldCount } from '../../session';
import { forgetDot, markSeen } from '../account';
import { amount, longAgo, moment } from '../format';
import Icon from '../Icon.vue';
import MenuButton from '../MenuButton.vue';
import MenuError from './MenuError.vue';

interface Message {
  text: string;
  time: number | null;
  points: number;
}
interface Row {
  name: string;
  href: string;
  messages: Message[];
  links: NavLink[];
  sensitive: boolean;
  seen: boolean;
  ids: number[];
}

defineProps<{ account: Account }>();

const rows = ref<Row[] | 'loading' | 'failed'>('loading');
const unseen = computed(() => Array.isArray(rows.value) && rows.value.some((row) => !row.seen));
const older = ref<'none' | 'ready' | 'loading' | 'failed'>('none');
const reminders = ref(0);
const list = useTemplateRef('list');
let pages = 0;
let turn = 0;

const toRow = (record: Notification): Row => {
  const all = record._aNotifications ?? [];
  return {
    name: record._aFocus._sName,
    href: gb(record._aFocus._sProfileUrl),
    messages: all
      .map((n) => ({ text: plainText(n._sSentence), time: n._tsDate ?? null, points: n._iPoints ?? 0 }))
      .filter((message) => message.text),
    links: all
      .flatMap((n) => Object.entries(n._aLinks ?? {}))
      .map(([href, name]) => ({ name: plainText(name), href: gb(href) }))
      .filter((link) => /^https?:/.test(link.href)),
    sensitive: (record._aFocus._sInitialVisibility ?? 'show') !== 'show',
    seen: record._bIsSeen ?? true,
    ids: record._aRowIds ?? [],
  };
};

async function fetchPage(nr: number): Promise<Row[]> {
  const mine = turn;
  const answer = await apiGet<Records<Notification>>(`Member/PersonalNotifications?_nPage=${nr}`);
  if (mine === turn) {
    pages = nr;
    older.value = answer._aMetadata?._bIsComplete === false ? 'ready' : 'none';
  }
  return answer._aRecords.filter((record) => record._aFocus?._sProfileUrl).map(toRow);
}

async function load() {
  const mine = ++turn;
  if (!Array.isArray(rows.value)) rows.value = 'loading';
  // An extra. The number is also on the avatar menu.
  withheldCount().then((count) => (reminders.value = count), () => {});
  const first = await fetchPage(1).catch(() => 'failed' as const);
  if (mine === turn) rows.value = first;
}

async function showOlder(event: Event) {
  if (older.value === 'loading') return;
  const mine = turn;
  const keyboard = (event.currentTarget as HTMLElement).matches(':focus-visible');
  older.value = 'loading';
  try {
    const more = await fetchPage(pages + 1);
    if (mine !== turn || !Array.isArray(rows.value)) return;
    // A new notification moves the others up, so a page can repeat the end of the one before.
    const known = new Set(rows.value.map((row) => row.ids[0]));
    const before = rows.value.length;
    rows.value = [...rows.value, ...more.filter((row) => row.ids[0] === undefined || !known.has(row.ids[0]))];
    await nextTick();
    if (keyboard) list.value?.children[before]?.querySelector('a')?.focus();
  } catch {
    if (mine === turn) older.value = 'failed';
  }
}

function mark(marked: Row[], path: string, body?: object) {
  for (const row of marked) row.seen = true;
  apiPatch(path, body).catch(() => {});
  if (!unseen.value) forgetDot('notifications');
}

/** The button that was used goes away. The focus stays in the menu, so the keyboard still works there. */
async function keepFocus(event: Event, selector: string) {
  const next = (event.currentTarget as Element).closest(selector)!;
  await nextTick();
  (next.querySelector<HTMLElement>(':scope > a') ?? (next as HTMLElement)).focus();
}

function markOne(row: Row, event: Event) {
  keepFocus(event, '.note');
  mark([row], 'Member/PersonalNotifications/MarkAsSeen', { _aRowIds: row.ids });
}

function markAll(event: Event) {
  keepFocus(event, '.panel');
  mark(rows.value as Row[], 'Member/PersonalNotifications/MarkAllAsSeen');
}
</script>

<template>
  <MenuButton label="Notifications" icon="bell" icon-only :dot="account.unseen.notifications || account.unseen.activity ? 'new' : undefined" dot-label="new" @open="load">
    <div class="panel-head">
      <p class="panel-title">Notifications</p>
      <button v-if="unseen" type="button" @click="markAll">Mark all as seen</button>
    </div>
    <p v-if="rows === 'loading'" class="panel-text">Loading notifications...</p>
    <MenuError v-else-if="rows === 'failed'" what="Notifications" />
    <p v-else-if="!rows.length" class="panel-text">No notifications.</p>
    <template v-else>
      <ul ref="list" aria-label="Latest notifications">
        <li v-for="(row, index) in rows" :key="index" class="note" :class="{ unseen: !row.seen }">
          <a :href="row.href">
            <span>
              <strong>{{ row.name }}</strong> <em v-if="row.sensitive">Sensitive</em>
              <small v-for="(message, i) in row.messages" :key="i">
                {{ message.text }}
                <span v-if="message.points">{{ message.points > 0 ? '+' : '−' }}{{ amount(Math.abs(message.points), 'point') }}</span>
                <time v-if="message.time" :title="moment(message.time)">{{ longAgo(message.time) }}</time>
              </small>
            </span>
          </a>
          <button v-if="!row.seen" type="button" :aria-label="`Mark &quot;${row.name}&quot; as seen`" title="Mark as seen" @click="markOne(row, $event)">New</button>
          <p v-if="row.links.length" class="extra">
            <a v-for="link in row.links" :key="link.href" :href="link.href">{{ link.name }}</a>
          </p>
        </li>
      </ul>
      <p v-if="older === 'failed'" class="panel-text" role="alert">Older notifications could not be loaded.</p>
      <button v-if="older !== 'none'" type="button" class="older" @click="showOlder">{{ older === 'loading' ? 'Loading older...' : 'Show older' }}</button>
    </template>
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
