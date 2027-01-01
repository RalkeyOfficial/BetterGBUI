<script setup lang="ts">
import { computed, nextTick, onMounted, useTemplateRef, watch } from 'vue';
import { loadSpotlight } from '../../api/games';
import { type StudioList, type View, viewHref } from '../../mode';
import { sectionOf } from '../../nav/sections';
import { gb } from '../../origin';
import { keys } from '../../queries/keys';
import { centerCurrent } from '../browse/centerCurrent';
import EntryBanner from '../browse/EntryBanner.vue';
import EntryStory from '../browse/EntryStory.vue';
import Listing from '../browse/Listing.vue';
import PartFailed from '../browse/PartFailed.vue';
import ReplyList from '../browse/ReplyList.vue';
import { REPLY_MODELS } from '../browse/replyModels';
import StudioAwards from '../browse/StudioAwards.vue';
import StudioPositions from '../browse/StudioPositions.vue';
import StudioRanks from '../browse/StudioRanks.vue';
import { useLoad } from '../browse/useLoad';
import Icon from '../Icon.vue';
import MenuButton from '../MenuButton.vue';

const props = defineProps<{ view: View }>();
const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();

const FIRST = ['spotlight', 'replies', 'Thread', 'Blog', 'Poll', 'Jam', 'News', 'Studio', 'Club'];
const REST = ['Question', 'Request', 'Idea', 'Wiki', 'Initiative'];

const tab = computed(() => (props.view.name === 'community' ? props.view.tab : 'spotlight'));
const studios = computed(() => (props.view.name === 'community' ? props.view.list : undefined));
const STUDIOS = [{ name: 'All studios' }, { list: 'ranks', name: 'Ranks' }, { list: 'awards', name: 'Awards' }, { list: 'open', name: 'Open positions' }] as const satisfies { list?: StudioList; name: string }[];
const STUDIO_PAGES = { ranks: StudioRanks, awards: StudioAwards, open: StudioPositions };
const section = computed(() => (['spotlight', 'replies'].includes(tab.value) ? null : sectionOf(tab.value)));
const nameOf = (key: string) => (key === 'spotlight' ? 'Spotlight' : key === 'replies' ? 'Latest replies' : sectionOf(key).name);
const href = (key: string) => viewHref({ name: 'community', tab: key });
const current = (key: string) => (key === tab.value ? 'page' : undefined);

const spotlight = useLoad((signal) => loadSpotlight('Util/Homepage', signal), () => keys.feed('spotlight'), () => tab.value === 'spotlight');

let settled = false;
function settle() {
  settled = true;
  emit('ready');
}
const onFailed = (error: unknown) => !settled && emit('failed', error);
watch(
  [tab, spotlight.data, spotlight.failed],
  () => {
    if (tab.value !== 'spotlight') return;
    if (spotlight.data.value) settle();
    else if (spotlight.failed.value) onFailed(new Error('no spotlight'));
  },
  { immediate: true },
);

const row = useTemplateRef('row');
const studioRow = useTemplateRef('studioRow');
const center = () => [row.value, studioRow.value].forEach((one) => one && centerCurrent(one));
onMounted(center);
watch([tab, studios], async (now) => {
  await nextTick();
  center();
});
</script>

<template>
  <div>
    <div class="head">
      <h1 data-focus tabindex="-1">Community</h1>
      <a v-if="section" class="btn push" :href="gb(`/${section.slug}/add`)">
        <Icon name="plus" />Add {{ section.model === 'News' ? '' : /^[aeiou]/i.test(section.one) ? 'an ' : 'a ' }}{{ section.one.toLowerCase() }}
      </a>
    </div>
    <nav ref="row" class="tabs" aria-label="Community">
      <a v-for="key in FIRST" :key="key" :href="href(key)" :aria-current="current(key)">{{ nameOf(key) }}</a>
      <MenuButton :label="REST.includes(tab) ? `${nameOf(tab)}, more sections` : 'More'" align="left" fixed :class="{ here: REST.includes(tab) }">
        <template #button><span>{{ REST.includes(tab) ? nameOf(tab) : 'More' }}</span><Icon name="chevron-down" /></template>
        <a v-for="key in REST" :key="key" :href="href(key)" :aria-current="current(key)">{{ nameOf(key) }}</a>
      </MenuButton>
    </nav>

    <nav v-if="tab === 'Studio'" ref="studioRow" class="choices studio-lists" aria-label="Studios">
      <a v-for="one in STUDIOS" :key="one.name" :href="viewHref({ name: 'community', tab: 'Studio', ...('list' in one && { list: one.list }) })" :aria-current="studios === ('list' in one ? one.list : undefined) ? 'page' : undefined">{{ one.name }}</a>
    </nav>

    <component :is="STUDIO_PAGES[studios]" v-if="studios" :key="studios" @ready="settle" @failed="onFailed" />
    <ReplyList v-else-if="tab === 'replies'" :models="REPLY_MODELS" @ready="settle" @failed="onFailed" />
    <Listing v-else-if="section" :key="tab" :model="tab" stories with-game @ready="settle" @failed="onFailed" />
    <PartFailed v-else-if="spotlight.failed.value" what="The spotlight" @retry="spotlight.retry" />
    <template v-else-if="spotlight.data.value">
      <ul class="stories"><EntryStory v-for="entry in spotlight.data.value.entries" :key="entry.key" :entry="entry" long /></ul>
      <section v-if="spotlight.data.value.groups.length" class="block" aria-labelledby="bgbui-groups">
        <div class="head"><h2 id="bgbui-groups">Studios and clubs</h2></div>
        <ul class="banners"><EntryBanner v-for="{ entry, note } in spotlight.data.value.groups" :key="entry.key" :entry="entry" :note="note" /></ul>
      </section>
    </template>
  </div>
</template>

<style>
.browse .studio-lists {
  margin-bottom: 14px;
}
</style>
