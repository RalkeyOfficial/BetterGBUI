<script setup lang="ts">
import { computed, ref } from 'vue';
import { apiGet } from '../../api/client';
import type { InstallersMenu } from '../../api/types';
import { ALL_PAGES, type NavLink } from '../../nav/links';
import { matches } from '../../nav/search';
import { gb } from '../../origin';
import { kept } from '../../queries/client';
import { keys } from '../../queries/keys';
import { account } from '../account';
import FindField from './FindField.vue';

const query = ref('');
const managers = ref<NavLink[] | 'closed' | 'loading' | 'failed'>('closed');

async function showManagers() {
  managers.value = 'loading';
  managers.value = await kept(keys.kept('managers'), () => apiGet<InstallersMenu>('Member/Navigator/Installers'))
    .then((menu) =>
      Object.values(menu._aModManagers)
        .map((m) => ({ name: m._sInstallerName, href: gb(m._sInstallerUrl) }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    )
    .catch(() => 'failed' as const);
}

const groups = computed(() => {
  const version = account.value?.version;
  const all = ALL_PAGES.map((group) =>
    group.title === 'GameBanana' && version
      ? { ...group, links: [{ name: `What's new in ${version.name}`, href: version.url }, ...group.links] }
      : group,
  );
  all.push({
    title: 'Mod managers',
    links: [{ name: 'Installers wiki', href: gb('/wikis/1999') }, ...(Array.isArray(managers.value) ? managers.value : [])],
  });
  const search = query.value.trim();
  return all
    .map((group) => ({ ...group, links: group.links.filter((link) => matches(search, link.name, group.title)) }))
    .filter((group) => group.links.length);
});
</script>

<template>
  <div class="all-pages">
    <h1 data-focus tabindex="-1">All pages</h1>
    <FindField v-model="query" label="Find a page" />
    <p v-if="!groups.length" class="muted" role="status">No page has that name.</p>
    <div class="groups">
      <section v-for="group in groups" :key="group.title">
        <h2>{{ group.title }}</h2>
        <ul>
          <li v-for="link in group.links" :key="link.href">
            <a :href="link.href" :rel="link.external ? 'noreferrer' : undefined">{{ link.name }}</a>
          </li>
        </ul>
        <template v-if="group.title === 'Mod managers' && !Array.isArray(managers)">
          <button v-if="managers === 'closed'" type="button" @click="showManagers">Show mod managers</button>
          <p v-else class="muted">{{ managers === 'loading' ? 'Loading...' : 'The mod managers could not be loaded.' }}</p>
        </template>
      </section>
    </div>
  </div>
</template>

<style>
.all-pages .find {
  max-width: 420px;
  margin: 20px 0 8px;
}

.groups {
  columns: 220px;
  column-gap: 40px;
}

.groups section {
  break-inside: avoid;
  padding-top: 20px;
}

.groups section:last-child {
  break-inside: auto;
}

.all-pages .groups h2 {
  margin: 0 0 6px;
  font-size: 15px;
}

.groups a,
.groups button {
  display: block;
  padding: 5px 0;
  color: var(--muted);
}

.groups button {
  color: var(--accent);
}

.groups a:hover,
.groups button:hover {
  color: var(--text);
  text-decoration: underline;
  text-underline-offset: 3px;
}
</style>
