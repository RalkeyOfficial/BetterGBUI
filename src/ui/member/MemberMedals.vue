<script setup lang="ts">
import { computed } from 'vue';
import { loadMedals, loadProgress } from '../../api/profileLists';
import { keys } from '../../queries/keys';
import PartFailed from '../browse/PartFailed.vue';
import { useLoad } from '../browse/useLoad';
import TimeAgo from '../post/TimeAgo.vue';
import { useMember } from './context';
import PartLinks from './PartLinks.vue';

const props = defineProps<{ part: string }>();
const { profile } = useMember();
const { data, failed, retry } = useLoad(
  async (signal) => (props.part === 'medals' ? { medals: await loadMedals(profile.id, signal) } : { progress: await loadProgress(profile.id, signal) }),
  () => [...keys.member(profile.id), props.part],
);

const GRADES = { legendary: 'Legendary', rare: 'Rare', normal: 'Normal' };
const groups = computed(() => {
  const all = data.value?.medals ?? [];
  const known = Object.entries(GRADES).map(([grade, name]) => ({ name, medals: all.filter((medal) => medal.grade === grade) }));
  return [...known, { name: 'Other', medals: all.filter((medal) => !(medal.grade in GRADES)) }].filter(({ medals }) => medals.length);
});
</script>

<template>
  <section class="part">
    <h2 class="sr">Medals</h2>
    <PartLinks tab="medals" :parts="{ medals: 'Medals', medalprogress: 'Progress' }" :current="part" />
    <PartFailed v-if="failed" :what="part === 'medals' ? 'The medals' : 'The progress'" @retry="retry" />
    <p v-else-if="!data" class="nothing" role="status">Loading…</p>
    <template v-else-if="data.medals">
      <p v-if="!groups.length" class="nothing">No medals yet.</p>
      <template v-for="group in groups" :key="group.name">
        <h3>{{ group.name }} <span class="how-many">{{ group.medals.length }}</span></h3>
        <ul class="medal-list">
          <li v-for="medal in group.medals" :key="medal.key"><img :src="medal.picture" alt="" loading="lazy" /><span><b>{{ medal.name }}</b><small v-if="medal.at"><TimeAgo :at="medal.at" /></small></span></li>
        </ul>
      </template>
    </template>
    <p v-else-if="!data.progress.length" class="nothing">Nothing here yet.</p>
    <ul v-else class="medal-list missing">
      <li v-for="one in data.progress" :key="one.key"><img :src="one.picture" alt="" loading="lazy" /><span><b>{{ one.name }}</b><small>{{ Math.floor(one.part * 100) }}%</small><span class="meter"><i :style="{ width: `${one.part * 100}%` }" /></span></span></li>
    </ul>
  </section>
</template>
