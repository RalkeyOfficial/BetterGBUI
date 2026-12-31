<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { SUBLOG_SORTS } from '../../api/profileLists';
import EntryList from '../browse/EntryList.vue';
import { useList } from '../browse/useList';
import Icon from '../Icon.vue';
import { setQuery, useAddress } from '../views/router';
import { useMember } from './context';
import { submissions, submissionsKey } from './submissions';

const { profile } = useMember();
const address = useAddress();
const asked = (key: string) => address.value.searchParams.get(key) ?? '';

const sort = computed(() => SUBLOG_SORTS.find(({ value }) => value === asked('_sSort'))?.value ?? 'udate');
/** Names start at A, everything else with the most or the latest. */
const usual = computed(() => sort.value !== 'name');
const down = computed(() => (asked('_sDirection') ? asked('_sDirection') !== 'ASC' : usual.value));
const name = computed(() => asked('_sName'));
const order = computed(() => ({ sort: sort.value, down: down.value, name: name.value }));
const list = useList(() => submissionsKey(profile.id, order.value), () => submissions(profile.id, order.value));

const setSort = (event: Event) => {
  const { value } = event.target as HTMLSelectElement;
  setQuery({ _sSort: value === 'udate' ? null : value, _sDirection: null });
};
const turn = () => setQuery({ _sDirection: down.value === usual.value ? (down.value ? 'ASC' : 'DESC') : null });

const text = ref(name.value);
let timer: ReturnType<typeof setTimeout> | undefined;
watch(name, (now) => {
  if (now.trim() !== text.value.trim()) text.value = now;
});
function setName(): void {
  clearTimeout(timer);
  setQuery({ _sName: text.value.trim() });
}
function onType(): void {
  clearTimeout(timer);
  timer = setTimeout(setName, 350);
}
function reset(): void {
  text.value = '';
  setName();
}
onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <div class="toolbar">
    <span class="ordering">
      <label>Order <select :value="sort" @change="setSort"><option v-for="one in SUBLOG_SORTS" :key="one.value" :value="one.value">{{ one.name }}</option></select></label>
      <button type="button" class="btn" aria-label="Turn the order around" title="Turn the order around" :aria-pressed="down !== usual" @click="turn"><Icon :name="down ? 'arrow-down' : 'arrow-up'" /></button>
    </span>
    <span class="tail">
      <form class="field" role="search" @submit.prevent="setName">
        <Icon name="search" />
        <input v-model="text" type="search" placeholder="Search submissions" aria-label="Search submissions" autocomplete="off" @input="onType" />
      </form>
    </span>
  </div>
  <EntryList :list="list" with-game :added="sort === 'date'">
    <p class="nothing">
      <template v-if="name.trim()">Nothing has this in its name. <button type="button" class="link" @click="reset">Show everything</button></template>
      <template v-else>{{ profile.own ? 'You have not posted anything yet.' : 'No submissions yet.' }}</template>
    </p>
  </EntryList>
</template>
