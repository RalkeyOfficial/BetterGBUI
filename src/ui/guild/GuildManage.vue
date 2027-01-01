<script setup lang="ts">
import { computed } from 'vue';
import { loadGuildPortal } from '../../api/guildPortal';
import { sectionOf } from '../../nav/sections';
import { gb, original } from '../../origin';
import { keys } from '../../queries/keys';
import { useLoad } from '../browse/useLoad';
import ItemRows, { type Row } from '../ItemRows.vue';
import { kindOf } from '../post/context';
import { useGuild } from './context';

const { guild } = useGuild();
const { model, id } = guild;
const { slug } = sectionOf(model);
const { data, failed, retry } = useLoad((signal) => loadGuildPortal(model, id, signal), () => [...keys.guild(model, id), 'portal']);

const groups = computed(() =>
  data.value && 'groups' in data.value
    ? data.value.groups.map(({ name, items }) => ({ name, rows: items.map((one): Row => ({ key: one.url, name: one.title, href: one.url, desc: one.about, note: one.unset ? 'Not set' : undefined, alert: one.count })) }))
    : null,
);
const why = computed(() => (data.value && 'refused' in data.value ? data.value.refused || `Only the leaders of this ${kindOf(model)} can change it.` : ''));
/** What GameBanana has in its menu instead of in the list. */
const MORE: Row[] = [
  ...(model === 'Studio' ? [{ key: 'ownership', name: 'Ownership requests', desc: 'Someone else wants to take over', href: gb(`/studios/admin/ownershipreqs/${id}`) }] : []),
  { key: 'tickets', name: 'Tickets', desc: 'Reports about this page', href: gb(`/${slug}/admin/tickets/${id}`) },
  { key: 'withhold', name: 'Withhold', desc: 'Hide it for now', href: gb(`/${slug}/admin/withhold/${id}`) },
];
const theirs = original(`/${slug}/settings/${id}`);
</script>

<template>
  <section class="part guild-manage">
    <h2 class="sr">Manage</h2>
    <p v-if="failed" role="alert">The list of settings could not be loaded. <button type="button" class="link" @click="retry">Try again</button> or <a class="link" :href="theirs">open it on GameBanana</a></p>
    <p v-else-if="!data" class="muted" role="status">Loading…</p>
    <p v-else-if="!groups">{{ why }} <button type="button" class="link" @click="retry">Try again</button> or <a class="link" :href="theirs">open it on GameBanana</a></p>
    <template v-else>
      <template v-for="group in groups" :key="group.name">
        <h3 v-if="group.name">{{ group.name }}</h3>
        <ItemRows :rows="group.rows" />
      </template>
      <h3>More</h3>
      <ItemRows :rows="MORE" />
    </template>
  </section>
</template>
