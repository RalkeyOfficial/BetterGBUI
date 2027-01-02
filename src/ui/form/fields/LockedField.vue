<script setup lang="ts">
import { computed } from 'vue';
import { gb } from '../../../origin';
import Icon from '../../Icon.vue';
import { useForm } from '../useForm';

/** What this account has to buy first. */
const { copy, account } = useForm();
const PORTFOLIO = ['Portfolio', 'Adds it to a page with your best work, with its own picture if you want.'] as const;
const KNOWN: Record<string, readonly [name: string, about: string]> = {
  PortfolioImage: PORTFOLIO,
  PortfolioToggle: PORTFOLIO,
  AnalyticsToggle: ['Analytics', 'Views and downloads per day.'],
  DownloadLogMode: ['Download Log', 'Shows who downloaded it.'],
};
const all = computed(() => new Map(copy.value?.parts.filter((one) => one.locked).map(({ id, title, about }) => KNOWN[id] ?? [title, about])));
</script>

<template>
  <ul class="add-locks">
    <li v-for="[name, about] in all" :key="name"><Icon name="lock" /><span><b>{{ name }}</b><small>{{ about }}</small></span></li>
  </ul>
  <a class="link" target="_blank" :href="gb(`/members/settings/unlocks/${account}`)">See what they cost</a>
</template>
