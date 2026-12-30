<script setup lang="ts">
import { type SectionKey, viewHref } from '../../mode';
import { PLACES } from '../../nav/places';
import Icon from '../Icon.vue';
import type { IconName } from '../icons';

defineProps<{ sections: SectionKey[]; current: SectionKey | null }>();
</script>

<template>
  <nav class="section-list" aria-label="Settings sections">
    <a
      v-for="key in sections"
      :key="key"
      :href="viewHref({ name: 'settings', section: key })"
      :aria-current="key === current ? 'page' : undefined"
    >
      <Icon :name="PLACES[key].icon as IconName" />{{ PLACES[key].title }}
    </a>
  </nav>
</template>

<style>
.section-list a {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 42px;
  padding: 0 12px;
  border-radius: var(--radius);
  color: var(--muted);
}

.section-list a:hover {
  background: var(--raised);
  color: var(--text);
}

.section-list a[aria-current] {
  background: var(--raised);
  color: var(--text);
  font-weight: 600;
}

.section-list a[aria-current] .icon {
  color: var(--accent);
}
</style>
