<script setup lang="ts">
import { computed, provide, ref, shallowReactive } from 'vue';
import { loadAwards, loadSectionRanks } from '../../api/guild';
import { readTemplate } from '../../api/ownTexts';
import { type GuildTab, viewHref } from '../../mode';
import { sectionOf } from '../../nav/sections';
import { original } from '../../origin';
import { keys } from '../../queries/keys';
import EntryTile from '../browse/EntryTile.vue';
import PartFailed from '../browse/PartFailed.vue';
import { useLoad } from '../browse/useLoad';
import { full } from '../format';
import FaceGrid from '../member/FaceGrid.vue';
import ProfilePart from '../member/ProfilePart.vue';
import { kindOf, TALK, type Talk } from '../post/context';
import PostComments from '../post/PostComments.vue';
import RichText from '../post/RichText.vue';
import AddToGuild from './AddToGuild.vue';
import AskButton from './AskButton.vue';
import { useGuild } from './context';
import GuildPosts from './GuildPosts.vue';
import PositionList from './PositionList.vue';

const { guild, crew, may, standing } = useGuild();
const { model, id } = guild;
const studio = model === 'Studio';
const talk = shallowReactive<Talk>({ model, id, comments: 0, commentsMode: 'open', asks: '', by: null });
provide(TALK, {
  talk,
  change: (patch) => void Object.assign(talk, patch),
  rights: computed(() => (may.value === null ? null : { Post_Add: may.value })),
});
const to = (tab: GuildTab) => viewHref({ name: 'guild', model, id, tab, part: '' });
/** GameBanana does not say which form is for what, so they are all in one list. */
const edit = computed(() => (standing.value === 'leader' ? to('manage') : undefined));

const own = computed(() => readTemplate(guild.template));
const chosen = computed(() => new Set(guild.parts));
const people = computed(() => crew.data.value?.items.map(({ who }) => who) ?? []);

const ranks = useLoad((signal) => loadSectionRanks(id, signal), () => [...keys.guild(model, id), 'ranks'], () => studio && chosen.value.has('Rank'));
const awards = useLoad((signal) => loadAwards(id, signal), () => [...keys.guild(model, id), 'awards'], () => studio);
/** At the side, GameBanana's names for what has something to show. */
const THERE: Record<string, () => boolean> = {
  Leadership: () => guild.leaders.length > 0,
  MembersList: () => people.value.length > 0 || crew.failed.value,
  SocialLinks: () => guild.links.length > 0,
  Development: () => guild.games.length + guild.skills.length > 0,
  Rank: () => ranks.failed.value || !!ranks.data.value?.length,
  Awards: () => awards.failed.value || !!awards.data.value?.length,
};
const beside = computed(() => [...new Set([...guild.parts, 'Awards'])].filter((part) => Object.hasOwn(THERE, part) && THERE[part]!()));

/** The first ones, until someone wants them all. */
const FEW = 4;
const all = ref(false);
const picks = computed(() => (all.value ? guild.picks : guild.picks.slice(0, FEW)));
const site = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
const month = (time: number) => new Date(time * 1000).toLocaleDateString('en', { month: 'short', year: 'numeric' });
</script>

<template>
  <div class="overview">
    <div class="main-parts">
      <ProfilePart v-if="guild.about.trim() && chosen.has('Blurb')" title="About" :edit="edit"><RichText :html="guild.about" /></ProfilePart>
      <template v-for="(one, i) in own.texts" :key="i"><ProfilePart v-if="one.wide" :title="one.title" :edit="edit"><RichText :html="one.html" /></ProfilePart></template>
      <ProfilePart v-if="guild.picks.length && chosen.has('FeaturedSubs')" title="Picked by the leaders" :edit="edit">
        <div class="tiles"><EntryTile v-for="entry in picks" :key="entry.key" :entry="entry" with-game awards /></div>
        <p v-if="picks.length < guild.picks.length" class="guild-more"><button type="button" class="btn" @click="all = true">Show all {{ guild.picks.length }}</button></p>
      </ProfilePart>
      <GuildPosts v-if="studio" />
      <ProfilePart v-if="guild.positions.length" title="Open positions" :count="guild.positions.length" :edit="edit"><PositionList v-slot="{ skill }" :positions="guild.positions"><AskButton :skill="skill" /></PositionList></ProfilePart>
      <PostComments v-if="chosen.has('PostsList')" />
    </div>
    <div class="side-parts">
      <AddToGuild v-if="edit" :href="edit" />
      <template v-for="part in beside" :key="part">
        <ProfilePart v-if="part === 'Leadership'" title="Leadership" :count="guild.leaders.length"><FaceGrid :people="guild.leaders" /></ProfilePart>
        <ProfilePart v-else-if="part === 'MembersList'" title="Members" :count="guild.members" :href="to('members')">
          <PartFailed v-if="crew.failed.value" what="The members" @retry="crew.retry" />
          <FaceGrid v-else :people="people" />
        </ProfilePart>
        <ProfilePart v-else-if="part === 'SocialLinks'" title="Social links" :edit="edit">
          <ul class="guild-links"><li v-for="url in guild.links" :key="url"><a class="link" :href="url" rel="noopener nofollow">{{ site(url) }}</a></li></ul>
        </ProfilePart>
        <ProfilePart v-else-if="part === 'Development'" title="What they do" :edit="edit">
          <ul v-if="guild.games.length" class="labels" aria-label="Games"><li v-for="game in guild.games" :key="game.name" class="little"><img v-if="game.icon" :src="game.icon" alt="" loading="lazy" />{{ game.name }}</li></ul>
          <ul v-if="guild.skills.length" class="labels" aria-label="Skills"><li v-for="skill in guild.skills" :key="skill" class="little">{{ skill }}</li></ul>
        </ProfilePart>
        <ProfilePart v-else-if="part === 'Rank'" title="Rank" :href="viewHref({ name: 'community', tab: 'Studio', list: 'ranks' })">
          <PartFailed v-if="ranks.failed.value" what="The ranks" @retry="ranks.retry" />
          <template v-else>
            <ul class="guild-pairs"><li v-for="one in ranks.data.value" :key="one.name"><span>{{ one.name }}</span><b>#{{ full(one.rank) }}</b></li></ul>
            <p class="muted">By the number of submissions.</p>
          </template>
        </ProfilePart>
        <ProfilePart v-else title="Awards" :count="awards.data.value?.length">
          <PartFailed v-if="awards.failed.value" what="The awards" @retry="awards.retry" />
          <ul v-else class="guild-pairs"><li v-for="one in awards.data.value!.slice(0, 6)" :key="one.key"><span>{{ one.text }}</span><span v-if="one.at" class="muted">{{ month(one.at) }}</span></li></ul>
        </ProfilePart>
      </template>
      <template v-for="(one, i) in own.texts" :key="i"><ProfilePart v-if="!one.wide" :title="one.title" :edit="edit"><RichText :html="one.html" /></ProfilePart></template>
      <section v-if="own.apps" class="part"><p class="muted">{{ own.apps === 1 ? 'One app' : `${own.apps} apps` }} of this {{ kindOf(model) }} only {{ own.apps === 1 ? 'works' : 'work' }} on GameBanana's own page. <a class="link" :href="original(`/${sectionOf(model).slug}/${id}`)">Open it there</a></p></section>
    </div>
  </div>
</template>
