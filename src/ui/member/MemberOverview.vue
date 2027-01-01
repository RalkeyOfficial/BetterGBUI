<script setup lang="ts">
import { computed, provide, shallowReactive } from 'vue';
import { readTemplate } from '../../api/ownTexts';
import { type MemberTab, viewHref } from '../../mode';
import { gb, original } from '../../origin';
import EntryTile from '../browse/EntryTile.vue';
import { full } from '../format';
import { TALK, type Talk } from '../post/context';
import MemberName from '../post/MemberName.vue';
import PostComments from '../post/PostComments.vue';
import RichText from '../post/RichText.vue';
import AddToProfile from './AddToProfile.vue';
import { useMember } from './context';
import DutyList from './DutyList.vue';
import FaceGrid from './FaceGrid.vue';
import FactList from './FactList.vue';
import { factTitle, formHref, FORMS, OWN_TEXT } from './forms';
import GuildList from './GuildList.vue';
import LatestPosts from './LatestPosts.vue';
import LogLines from './LogLines.vue';
import MedalGrid from './MedalGrid.vue';
import ProfilePart from './ProfilePart.vue';

const { profile, numbers, may } = useMember();
const talk = shallowReactive<Talk>({ model: 'Member', id: profile.id, comments: 0, commentsMode: 'open', asks: '', by: profile });
provide(TALK, {
  talk,
  change: (patch) => void Object.assign(talk, patch),
  rights: computed(() => (may.value === null ? null : { Post_Add: may.value })),
});
const known = computed(() => ({ ...numbers.value, ...profile.numbers }));
const to = (tab: MemberTab, part = '') => viewHref({ name: 'member', id: profile.id, tab, part });
/** Only the owner can change a part, and not every part has a form. */
const edit = (form: string | undefined) => (form && profile.own ? formHref(form, profile.id) : undefined);

const own = computed(() => readTemplate(profile.template));
const chosen = computed(() => [...new Set(profile.parts)]);

/** The parts beside the text that have something to show. */
const THERE: Record<string, () => boolean> = {
  Responsibilities: () => profile.duties.length > 0,
  Medals: () => profile.medals.length > 0,
  Buddies: () => profile.friends.length > 0,
  Subscribers: () => profile.followers.length > 0,
  StudioMembership: () => profile.studios.length > 0,
  ClubMembership: () => profile.clubs.length > 0,
  Points: () => profile.rank > 0,
  Unlocks: () => profile.unlocks.length > 0,
  Awards: () => profile.awards.length > 0,
  PointsLog: () => profile.pointsLog.length > 0,
  Portfolio: () => profile.portfolio.length > 0,
  FeaturedSubs: () => profile.featured.length > 0,
};
const beside = computed(() => chosen.value.filter((part) => THERE[part]?.() ?? profile.facts[part]?.length));
</script>

<template>
  <div class="overview">
    <div class="main-parts">
      <ProfilePart v-if="profile.announcement && chosen.includes('Gsa')" title="Announcement" :edit="edit(FORMS.Gsa)"><RichText :html="profile.announcement" /></ProfilePart>
      <template v-for="(one, i) in own.texts" :key="i"><ProfilePart v-if="one.wide" :title="one.title" :edit="edit(OWN_TEXT)"><RichText :html="one.html" /></ProfilePart></template>
      <ProfilePart v-if="profile.staffBio && chosen.includes('StaffProfile')" title="Staff bio" :edit="edit(FORMS.StaffProfile)"><RichText :html="profile.staffBio" /></ProfilePart>
      <LatestPosts />
      <PostComments v-if="chosen.includes('PostsList')" />
    </div>
    <div class="side-parts">
      <AddToProfile v-if="profile.own" />
      <template v-for="part in beside" :key="part">
        <ProfilePart v-if="part === 'Responsibilities'" title="Responsibilities"><DutyList :duties="profile.duties" /></ProfilePart>
        <ProfilePart v-else-if="part === 'Medals'" title="Medals" :count="known.medals" :href="to('medals', 'medals')"><MedalGrid :medals="profile.medals" /></ProfilePart>
        <ProfilePart v-else-if="part === 'Buddies'" title="Buddies" :count="profile.buddies" :href="to('network', 'buddies')"><FaceGrid :people="profile.friends" /></ProfilePart>
        <ProfilePart v-else-if="part === 'Subscribers'" title="Subscribers" :count="profile.subscribers" :href="to('network', 'subscribers')"><FaceGrid :people="profile.followers" /></ProfilePart>
        <ProfilePart v-else-if="part === 'StudioMembership'" title="Studios" :href="to('network', 'studios')"><GuildList :guilds="profile.studios" /></ProfilePart>
        <ProfilePart v-else-if="part === 'ClubMembership'" title="Clubs" :href="to('network', 'clubs')"><GuildList :guilds="profile.clubs" /></ProfilePart>
        <ProfilePart v-else-if="part === 'Points'" title="Points">
          <p><b>{{ full(profile.points) }}</b> points, ranked {{ full(profile.rank) }}</p>
          <p v-if="profile.leader" class="muted">{{ full(profile.leader.ahead) }} points behind <a class="link" :href="profile.leader.who.url"><MemberName :who="profile.leader.who" /></a></p>
          <p v-if="profile.moved" class="muted">{{ profile.moved > 0 ? 'Climbed' : 'Dropped' }} {{ full(Math.abs(profile.moved)) }} ranks overnight</p>
        </ProfilePart>
        <ProfilePart v-else-if="part === 'Unlocks'" title="Unlocks">
          <ul class="labels"><li v-for="one in profile.unlocks" :key="one.name" class="little" :title="one.about">{{ one.name }}</li></ul>
        </ProfilePart>
        <ProfilePart v-else-if="part === 'Awards'" title="Awards"><LogLines :lines="profile.awards" /></ProfilePart>
        <ProfilePart v-else-if="part === 'PointsLog'" title="Points log" :href="gb(`/members/logs/pointslog/${profile.id}`)"><LogLines :lines="profile.pointsLog" /></ProfilePart>
        <ProfilePart v-else-if="part === 'Portfolio'" title="Portfolio"><div class="tiles"><EntryTile v-for="entry in profile.portfolio" :key="entry.key" :entry="entry" with-game small /></div></ProfilePart>
        <ProfilePart v-else-if="part === 'FeaturedSubs'" title="Featured" :count="known.featured" :href="to('featured')"><div class="tiles"><EntryTile v-for="entry in profile.featured" :key="entry.key" :entry="entry" with-game small /></div></ProfilePart>
        <ProfilePart v-else :title="factTitle(part)" :edit="edit(FORMS[part])"><FactList :facts="profile.facts[part]!" /></ProfilePart>
      </template>
      <template v-for="(one, i) in own.texts" :key="i"><ProfilePart v-if="!one.wide" :title="one.title" :edit="edit(OWN_TEXT)"><RichText :html="one.html" /></ProfilePart></template>
      <section v-if="own.apps" class="part"><p class="muted">{{ own.apps === 1 ? 'One app on this profile only works' : `${own.apps} apps on this profile only work` }} on GameBanana's own page. <a class="link" :href="original(`/members/${profile.id}`)">Open it there</a></p></section>
    </div>
  </div>
</template>
