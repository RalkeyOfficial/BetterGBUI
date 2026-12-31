<script setup lang="ts">
import { computed, ref } from 'vue';
import { type Works, workList } from '../../api/postLists';
import { keys } from '../../queries/keys';
import EntryTile from '../browse/EntryTile.vue';
import { useList } from '../browse/useList';
import { full } from '../format';
import Icon from '../Icon.vue';
import { usePost } from './context';
import ListMore from './ListMore.vue';

const props = defineProps<{ title: string; works: Works }>();
const { post } = usePost();

const FEW = 6;
const all = ref(false);
const list = useList(() => [...keys.post(post.model, post.id), props.works], () => workList(post.model, post.id, props.works), false);
const shown = computed(() => (all.value ? list.items.value : list.items.value.slice(0, FEW)));
const none = computed(() => list.state.value === 'done' && !list.items.value.length);

function open(): void {
  all.value = true;
  list.more();
}
</script>

<template>
  <section v-if="!none" :class="['works', works === 'Entries' ? 'o4' : 'o5']">
    <h2>{{ title }} <span v-if="list.total.value > FEW" class="muted">{{ full(list.total.value) }}</span></h2>
    <div class="tiles"><EntryTile v-for="entry in shown" :key="entry.key" :entry="entry" /></div>
    <button v-if="!all && list.items.value.length > FEW" type="button" class="more-btn" @click="open"><Icon name="chevron-down" />Show all {{ full(list.total.value) }}</button>
    <ListMore v-else :list="list" />
  </section>
</template>
