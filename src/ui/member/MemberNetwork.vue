<script setup lang="ts">
import { computed } from 'vue';
import { answerBuddy, changeBuddy, leaveGuild, revokeSubscriber, unsubscribe } from '../../api/acts';
import type { Guild } from '../../api/profile';
import { buddies, type EntryRow, guilds, loadRequestCounts, type PersonRow, requests, subscribers, type SubscriptionKind, subscriptions } from '../../api/profileLists';
import { after, write } from '../../queries/changes';
import { keys } from '../../queries/keys';
import Choices from '../browse/Choices.vue';
import { useLoad } from '../browse/useLoad';
import { day, lasting, longAgo } from '../format';
import { setQuery, useAddress } from '../views/router';
import { useMember } from './context';
import EntryRows from './EntryRows.vue';
import GuildRows from './GuildRows.vue';
import PartLinks from './PartLinks.vue';
import PersonRows from './PersonRows.vue';
import RowAct, { type RowChoice } from './RowAct.vue';
import RowList from './RowList.vue';

const props = defineProps<{ part: string }>();
const { profile, numbers, change } = useMember();
const { id } = profile;
const PARTS = { buddies: 'Buddies', subscribers: 'Subscribers', subscriptions: 'Subscriptions', studios: 'Studios', clubs: 'Clubs' };

const address = useAddress();
/** GameBanana's own way to say which list within a list. */
const inner = computed({
  get: () => address.value.searchParams.get('selectedTab') ?? '0',
  set: (value) => setQuery({ selectedTab: value === '0' ? null : value }),
});

const KINDS: { model: SubscriptionKind; name: string }[] = [
  { model: 'Content', name: 'Submissions' },
  { model: 'Member', name: 'Members' },
  { model: 'Studio', name: 'Studios' },
  { model: 'Game', name: 'Games' },
];
const kind = computed(() => KINDS[Number(inner.value)]?.model ?? 'Content');

const way = computed(() => (profile.own ? ({ 1: 'in', 2: 'out' } as const)[Number(inner.value)] : undefined));
const waitingKey = [...keys.member(id), 'requests', 'counts'];
// Without it only the numbers are missing.
const { data: waiting } = useLoad((signal) => loadRequestCounts(id, signal), () => waitingKey, () => profile.own);
const buddyLists = computed(() => [
  { value: '0', name: 'Your buddies' },
  { value: '1', name: 'Requests to you', count: waiting.value?.in },
  { value: '2', name: 'Your requests', count: waiting.value?.out },
]);

const aboutBuddy = ({ online, seen, at }: PersonRow) => [online ? 'Online' : seen && `Seen ${longAgo(seen)}`, at && `buddies for ${lasting(at)}`].filter(Boolean).join(', ');
const asked = ({ at }: PersonRow) => (at ? `Asked ${longAgo(at)}` : '');
const since = ({ at }: PersonRow) => (at ? `Since ${day(at)}` : '');

const buddy = (them: number) => (me: number) => after.buddy(them, me);
const unbuddy = ({ who }: PersonRow): RowChoice[] => [{ name: 'Unbuddy', sure: 'End this friendship?', act: async () => void (await changeBuddy(who.id, { buddy: true, asked: false })), changes: buddy(who.id) }];
const answers = ({ who }: PersonRow): RowChoice[] =>
  way.value === 'in'
    ? [{ name: 'Accept', act: () => answerBuddy(who.id, true), changes: buddy(who.id) }, { name: 'Decline', act: () => answerBuddy(who.id, false), changes: buddy(who.id) }]
    : [{ name: 'Withdraw', act: async () => void (await changeBuddy(who.id, { buddy: false, asked: true })), changes: buddy(who.id) }];
const remove = ({ row, who }: PersonRow): RowChoice[] => [{ name: 'Remove', sure: 'Remove this subscriber?', act: () => revokeSubscriber(row), changes: (me) => after.subscriber(who.id, me) }];
const leave = (guild: Guild): RowChoice[] => [{ name: 'Leave', sure: `Leave this ${guild.model.toLowerCase()}?`, act: () => leaveGuild(id, guild.model, guild.id), changes: (me) => after.guild(guild.model, guild.id, me) }];
const stop = ({ row, entry }: EntryRow): RowChoice[] => [{ name: 'Unsubscribe', act: () => unsubscribe(row), changes: (me) => [...after.follow(entry.model, entry.id, me), keys.of(entry.model, entry.id)] }];

// The rest of the profile shows these too.
const not = (gone: number) => (one: { id: number }) => one.id !== gone;
function parted({ who }: PersonRow): void {
  change({ buddies: Math.max(0, profile.buddies - 1), friends: profile.friends.filter(not(who.id)) });
}
function answered({ who }: PersonRow, choice: string): void {
  const which = way.value!;
  write<{ in: number; out: number }>(waitingKey, (all) => ({ ...all, [which]: Math.max(0, all[which] - 1) }));
  if (choice === 'Accept') change({ buddies: profile.buddies + 1, friends: [who, ...profile.friends] });
}
function removed({ who }: PersonRow): void {
  const left = Math.max(0, (profile.numbers.subscribers ?? numbers.value?.subscribers ?? profile.subscribers) - 1);
  change({ subscribers: left, numbers: { ...profile.numbers, subscribers: left }, followers: profile.followers.filter(not(who.id)) });
}
function left({ id: gone, model }: Guild): void {
  change(model === 'Studio' ? { studios: profile.studios.filter(not(gone)) } : { clubs: profile.clubs.filter(not(gone)) });
}
</script>

<template>
  <section class="part">
    <h2 class="sr">Network</h2>
    <PartLinks tab="network" :parts="PARTS" :current="props.part" />
    <template v-if="part === 'buddies'">
      <Choices v-if="profile.own" v-model="inner" class="inner" label="Buddies" :options="buddyLists" />
      <RowList v-if="way" :key="way" v-slot="{ rows, drop }" :of="[...keys.member(id), 'requests', way]" :source="requests(id, way)" one="request" :empty="way === 'in' ? 'Nobody is waiting for an answer.' : 'You are not waiting for an answer.'">
        <PersonRows v-slot="{ row }" :rows="rows" :note="asked"><RowAct :choices="answers(row)" @gone="(choice) => (drop(row), answered(row, choice))" /></PersonRows>
      </RowList>
      <RowList v-else key="buddies" v-slot="{ rows, drop }" :of="[...keys.member(id), 'buddies']" :source="buddies(id)" one="buddy" more="buddies" empty="No buddies yet.">
        <PersonRows v-slot="{ row }" :rows="rows" :note="aboutBuddy"><RowAct v-if="profile.own" :choices="unbuddy(row)" @gone="drop(row), parted(row)" /></PersonRows>
      </RowList>
    </template>
    <RowList v-else-if="part === 'subscribers'" key="subscribers" v-slot="{ rows, drop }" :of="[...keys.member(id), 'subscribers']" :source="subscribers(id)" one="subscriber" empty="No subscribers yet.">
      <PersonRows v-slot="{ row }" :rows="rows" :note="since"><RowAct v-if="profile.own" :choices="remove(row)" @gone="drop(row), removed(row)" /></PersonRows>
    </RowList>
    <template v-else-if="part === 'subscriptions'">
      <Choices v-model="inner" class="inner" label="Kind" :options="KINDS.map(({ name }, i) => ({ value: String(i), name }))" />
      <RowList :key="kind" v-slot="{ rows, drop }" :of="[...keys.member(id), 'subscriptions', kind]" :source="subscriptions(id, kind)" one="subscription">
        <EntryRows v-slot="{ row }" :rows="rows" :model="kind"><RowAct v-if="profile.own" :choices="stop(row)" @gone="drop(row)" /></EntryRows>
      </RowList>
    </template>
    <RowList v-else-if="part === 'studios'" key="studios" v-slot="{ rows, drop }" :of="[...keys.member(id), 'studios']" :source="guilds(id, 'Studio')" one="studio" empty="Not in a studio.">
      <GuildRows v-slot="{ row }" :rows="rows"><RowAct v-if="profile.own" :choices="leave(row)" @gone="drop(row), left(row)" /></GuildRows>
    </RowList>
    <RowList v-else key="clubs" v-slot="{ rows, drop }" :of="[...keys.member(id), 'clubs']" :source="guilds(id, 'Club')" one="club" empty="Not in a club.">
      <GuildRows v-slot="{ row }" :rows="rows"><RowAct v-if="profile.own" :choices="leave(row)" @gone="drop(row), left(row)" /></GuildRows>
    </RowList>
  </section>
</template>
