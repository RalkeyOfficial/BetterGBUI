<script setup lang="ts">
import { computed, ref } from 'vue';
import { prizeList } from '../../api/postLists';
import { keys } from '../../queries/keys';
import { useList } from '../browse/useList';
import { full } from '../format';
import Icon from '../Icon.vue';
import { usePost } from './context';
import ListMore from './ListMore.vue';
import MemberName from './MemberName.vue';

const { post } = usePost();

const FEW = 5;
const all = ref(false);
const list = useList(() => [...keys.post(post.model, post.id), 'winners'], () => prizeList(post.model, post.id), false);
const shown = computed(() => (all.value ? list.items.value : list.items.value.slice(0, FEW)));

function open(): void {
  all.value = true;
  list.more();
}
</script>

<template>
  <section class="o3">
    <h2>{{ post.model === 'Jam' ? 'Winners' : 'Points given out' }}</h2>
    <table v-if="shown.length" class="table">
      <thead><tr><th>{{ post.model === 'Jam' ? 'Winner' : 'Who' }}</th><th>{{ post.model === 'Jam' ? 'Entry' : 'For' }}</th><th>Points</th></tr></thead>
      <tbody>
        <tr v-for="prize in shown" :key="prize.key">
          <td><a v-if="prize.who" class="plain" :href="prize.who.url || undefined"><MemberName :who="prize.who" /></a><span v-else class="muted">Unknown</span></td>
          <td><template v-for="(entry, i) in prize.entries" :key="entry.key"><template v-if="i">, </template><a class="link" :href="entry.url">{{ entry.name }}</a></template><small v-if="prize.why">{{ prize.why }}</small></td>
          <td>{{ full(prize.points) }}</td>
        </tr>
      </tbody>
    </table>
    <button v-if="!all && list.items.value.length > FEW" type="button" class="more-btn" @click="open"><Icon name="chevron-down" />Show all {{ full(list.total.value) }}</button>
    <ListMore v-else :list="list" />
  </section>
</template>
