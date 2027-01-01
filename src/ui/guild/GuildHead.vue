<script setup lang="ts">
import { computed, ref } from 'vue';
import { type GuildTab, viewHref } from '../../mode';
import { sectionOf } from '../../nav/sections';
import { original } from '../../origin';
import Crumbs from '../browse/Crumbs.vue';
import { day } from '../format';
import Icon from '../Icon.vue';
import MenuButton from '../MenuButton.vue';
import { kindOf } from '../post/context';
import FollowButton from '../post/FollowButton.vue';
import MemberFace from '../post/MemberFace.vue';
import TimeAgo from '../post/TimeAgo.vue';
import { copy } from '../post/toast';
import { JOINING, useGuild } from './context';
import JoinButton from './JoinButton.vue';

const { guild, change, owner, standing } = useGuild();
const { model, id } = guild;
const { name: kinds, slug } = sectionOf(model);
const to = (tab: GuildTab) => viewHref({ name: 'guild', model, id, tab, part: '' });
const crumbs = computed(() => [{ name: 'Community', href: viewHref({ name: 'community', tab: 'spotlight' }) }, { name: kinds, href: viewHref({ name: 'community', tab: model }) }, { name: guild.name, href: to('overview') }]);

const others = computed(() => guild.leaders.filter((one) => one.id !== owner.value?.id).length);
const hint = computed(() => {
  const now = standing.value;
  if (now === 'leader' || now === 'member') return '';
  return now === 'asked' ? 'The leaders have not answered yet' : JOINING[now].hint;
});
const refused = ref('');
/** A picture that does not load leaves no hole. */
const broken = ref<string[]>([]);
const shows = (picture: string) => picture && !broken.value.includes(picture);
</script>

<template>
  <Crumbs :steps="crumbs" />
  <slot />
  <header class="member-head guild-head" :class="{ unsigned: !shows(guild.banner) }">
    <img v-if="shows(guild.banner)" class="guild-sign" :src="guild.banner" alt="" @error="broken.push(guild.banner)" />
    <div class="who-is">
      <div class="names">
        <h1 data-focus tabindex="-1">{{ guild.name }}</h1>
        <img v-if="shows(guild.flag)" class="guild-flag" :src="guild.flag" alt="" title="Their flag" @error="broken.push(guild.flag)" />
      </div>
      <p v-if="guild.motto" class="member-title">{{ guild.motto }}</p>
    </div>
    <p class="member-line">
      <span v-if="owner" class="guild-led">
        <MemberFace :who="owner" />
        <span>Led by <a class="link" :href="owner.url">{{ owner.name }}</a><template v-if="others"> and <a class="link" :href="to('members')">{{ others }} more</a></template></span>
      </span>
      <span v-if="guild.active"><Icon name="clock" /><span>Active <TimeAgo :at="guild.active" /></span></span>
      <span v-if="guild.started"><Icon name="calendar" />Started {{ day(guild.started) }}</span>
      <span>ID {{ id }}</span>
    </p>
    <div class="acts member-acts">
      <a v-if="standing === 'leader'" class="btn main" :href="to('manage')"><Icon name="wrench" />Manage {{ kindOf(model) }}</a>
      <JoinButton v-else @failed="refused = $event" />
      <FollowButton v-if="model === 'Studio' && !guild.owner" uncounted :model="model" :id="id" :subscription="guild.subscription" :subscribers="guild.subscribers" :done="change" @failed="refused = $event" />
      <MenuButton label="More" icon="ellipsis" icon-only fixed>
        <button type="button" @click="copy(to('overview'), 'The link is copied.')"><Icon name="link" />Copy link</button>
        <a :href="original(`/${slug}/${id}`)"><Icon name="external-link" />This page on GameBanana</a>
      </MenuButton>
      <small v-if="hint" class="guild-hint">{{ hint }}</small>
      <p v-if="refused" role="alert" class="bad">{{ refused }}</p>
    </div>
  </header>
</template>
