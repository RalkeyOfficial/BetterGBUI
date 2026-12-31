<script setup lang="ts">
import { computed, onMounted, useTemplateRef, watch } from 'vue';
import { type MemberTab, viewHref } from '../../mode';
import { gb } from '../../origin';
import { bySlug, sectionOf } from '../../nav/sections';
import { centerCurrent } from '../browse/centerCurrent';
import { short } from '../format';
import Icon from '../Icon.vue';
import type { IconName } from '../icons';
import MenuButton from '../MenuButton.vue';
import { useMember } from './context';
import { TAB_NAMES } from './tabNames';

const props = defineProps<{ tab: MemberTab }>();
const { profile, numbers, counts, posted } = useMember();
const { id } = profile;

const known = computed(() => ({ ...numbers.value, ...profile.numbers, submissions: posted.value?.total }));
const FIRST: Partial<Record<MemberTab, string>> = { network: 'buddies', medals: 'medals', lists: 'likes' };
const tabs = computed(() =>
  (Object.keys(TAB_NAMES) as MemberTab[]).map((tab) => ({
    tab,
    name: TAB_NAMES[tab],
    count: known.value[tab as keyof typeof known.value],
    href: viewHref({ name: 'member', id, tab, part: FIRST[tab] ?? '' }),
  })),
);

const ICONS: Record<string, IconName> = { updates: 'refresh-cw', posts: 'message-square', bitpit: 'archive', Collection: 'library' };
/** These have a tab or a place of their own. */
const ELSEWHERE = ['sublog', 'contributions', 'support'];
/** Pages that stay GameBanana's. */
const more = computed(() => [
  ...counts.value.flatMap(({ model, name, count }) => {
    const section = bySlug(sectionOf(model).slug);
    // Those of our own sections are on the tab Submissions.
    if (ELSEWHERE.includes(model) || (section && !section.own)) return [];
    return [{ name, count, icon: ICONS[model] ?? ('file-text' as const), path: `submissions/${section?.slug ?? model}` }];
  }),
  { name: 'Contributions', count: 0, icon: 'users' as const, path: 'submissions/contributions' },
  { name: 'Apps', count: 0, icon: 'box' as const, path: 'apps' },
  { name: 'Points log', count: 0, icon: 'hand-coins' as const, path: 'logs/pointslog' },
  { name: 'Stamps log', count: 0, icon: 'stamp' as const, path: 'logs/stampslog' },
  { name: 'Statistics', count: 0, icon: 'activity' as const, path: 'stats/overview' },
  { name: 'Support tickets', count: 0, icon: 'flag' as const, path: 'admin/tickets' },
  ...(profile.own ? [{ name: 'History', count: 0, icon: 'clock' as const, path: 'admin/history' }] : []),
]);

const row = useTemplateRef('row');
const center = () => row.value && centerCurrent(row.value);
onMounted(center);
// The numbers make the tabs wider.
watch([() => props.tab, tabs], center, { flush: 'post' });
</script>

<template>
  <nav ref="row" class="tabs" :aria-label="profile.own ? 'Your profile' : 'This member'">
    <a v-for="t in tabs" :key="t.tab" :href="t.href" :aria-current="t.tab === tab ? 'page' : undefined">{{ t.name }}<small v-if="t.count">{{ short(t.count) }}</small></a>
    <MenuButton label="More" align="left" fixed>
      <a v-for="one in more" :key="one.path" :href="gb(`/members/${one.path}/${id}`)"><Icon :name="one.icon" />{{ one.name }}<span v-if="one.count" class="amount">{{ short(one.count) }}</span></a>
    </MenuButton>
  </nav>
</template>
