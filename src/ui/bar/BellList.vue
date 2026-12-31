<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';
import { apiGet, apiPatch } from '../../api/client';
import type { ListSource } from '../../api/lists';
import type { Notification, Records } from '../../api/types';
import { plainText } from '../../nav/html';
import type { NavLink } from '../../nav/links';
import { gb } from '../../origin';
import { keys } from '../../queries/keys';
import { forgetDot } from '../account';
import { useList } from '../browse/useList';
import { amount, longAgo, moment } from '../format';
import MenuError from './MenuError.vue';

interface Message {
  text: string;
  time: number | null;
  points: number;
}
interface Row {
  key: string;
  name: string;
  href: string;
  messages: Message[];
  links: NavLink[];
  sensitive: boolean;
  seen: boolean;
  ids: number[];
}

const props = defineProps<{ member: number | null }>();

const toRow = (record: Notification, key: string): Row => {
  const all = record._aNotifications ?? [];
  return {
    key: String(record._aRowIds?.[0] ?? key),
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
const notifications: ListSource<Row> = async (page, signal) => {
  const answer = await apiGet<Records<Notification>>(`Member/PersonalNotifications?_nPage=${page}`, { signal });
  const items = answer._aRecords.filter((record) => record._aFocus?._sProfileUrl).map((record, i) => toRow(record, `${page}.${i}`));
  return { items, total: items.length, done: answer._aMetadata?._bIsComplete !== false };
};
const { items: rows, state, more, retry, change, settled } = useList(() => [...keys.menu('notifications'), props.member], () => notifications, false, true);
const unseen = computed(() => rows.value.some((row) => !row.seen));
const list = useTemplateRef('list');

function showOlder(event: Event): void {
  if (state.value === 'loading') return;
  const before = rows.value.length;
  const keyboard = (event.currentTarget as HTMLElement).matches(':focus-visible');
  if (state.value === 'failed') retry();
  else more();
  if (!keyboard) return;
  const stop = watch(state, async (now) => {
    if (now === 'loading') return;
    stop();
    await nextTick();
    list.value?.children[before]?.querySelector('a')?.focus();
  });
}

function mark(marked: Row[], path: string, body?: object): void {
  const left = rows.value.some((row) => !row.seen && !marked.includes(row));
  for (const row of marked) if (!row.seen) change({ ...row, seen: true });
  apiPatch(path, body).catch(() => {});
  if (!left) forgetDot('notifications');
}

/** The button that was used goes away. The focus stays in the menu, so the keyboard still works there. */
function keepFocus(event: Event, selector: string): void {
  const next = (event.currentTarget as Element).closest(selector)!;
  const stop = watch(rows, () => {
    stop();
    (next.querySelector<HTMLElement>(':scope > a') ?? (next as HTMLElement)).focus();
  }, { flush: 'post' });
}

function markOne(row: Row, event: Event): void {
  keepFocus(event, '.note');
  mark([row], 'Member/PersonalNotifications/MarkAsSeen', { _aRowIds: row.ids });
}

const marking = ref(false);
/** A refresh can bring one that was not there at the click, which then stays new. */
async function markAll(event: Event): Promise<void> {
  if (marking.value) return;
  keepFocus(event, '.panel');
  const shown = rows.value.flatMap((row) => row.ids);
  marking.value = true;
  const complete = await settled();
  marking.value = false;
  const known = rows.value.filter((row) => row.seen || row.ids.every((id) => shown.includes(id)));
  if (complete && known.length === rows.value.length) return mark(known, 'Member/PersonalNotifications/MarkAllAsSeen');
  const ids = rows.value.filter((row) => !row.seen).flatMap((row) => row.ids).filter((id) => shown.includes(id));
  if (ids.length) mark(known, 'Member/PersonalNotifications/MarkAsSeen', { _aRowIds: ids });
}
</script>

<template>
  <div class="panel-head">
    <p class="panel-title">Notifications</p>
    <button v-if="unseen" type="button" @click="markAll">{{ marking ? 'Marking...' : 'Mark all as seen' }}</button>
  </div>
  <p v-if="!rows.length && state === 'loading'" class="panel-text">Loading notifications...</p>
  <MenuError v-else-if="!rows.length && state === 'failed'" what="Notifications" />
  <p v-else-if="!rows.length" class="panel-text">No notifications.</p>
  <template v-else>
    <ul ref="list" aria-label="Latest notifications">
      <li v-for="row in rows" :key="row.key" class="note" :class="{ unseen: !row.seen }">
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
    <p v-if="state === 'failed'" class="panel-text" role="alert">Older notifications could not be loaded.</p>
    <button v-if="state !== 'done'" type="button" class="older" @click="showOlder">{{ state === 'loading' ? 'Loading older...' : 'Show older' }}</button>
  </template>
</template>
