<script setup lang="ts">
import { computed } from 'vue';
import { viewHref } from '../../mode';
import { gb, original } from '../../origin';
import { account } from '../account';
import Crumbs from '../browse/Crumbs.vue';
import { day, lasting } from '../format';
import Icon from '../Icon.vue';
import MenuButton from '../MenuButton.vue';
import MemberFace from '../post/MemberFace.vue';
import TimeAgo from '../post/TimeAgo.vue';
import { copy } from '../post/toast';
import { useMember } from './context';

const { profile } = useMember();
const href = viewHref({ name: 'member', id: profile.id, tab: 'overview', part: '' });
const crumbs = [{ name: 'Members', href: gb('/members') }, { name: profile.name, href }];
const namePicture = computed(() => account.value?.prefs.namePictures !== false && profile.namePicture);
</script>

<template>
  <Crumbs :steps="crumbs" />
  <slot />
  <header class="member-head">
    <div class="big-face">
      <MemberFace :who="profile" />
      <span v-if="profile.online?.now" class="live" title="Online" />
    </div>
    <div class="who-is">
      <div class="names">
        <h1 data-focus tabindex="-1">{{ profile.name }}</h1>
        <img v-if="namePicture" class="name-picture" :src="namePicture" alt="" />
        <span v-if="profile.honorary" class="badge">{{ profile.honorary }}</span>
        <a v-if="profile.ripe" class="badge" :href="gb('/ripe')" title="Supports GameBanana with a paid membership">Ripe</a>
      </div>
      <p v-if="profile.title" class="member-title">{{ profile.title }}</p>
    </div>
    <p class="member-line">
      <a v-if="profile.studio" :href="profile.studio.url" :title="profile.studio.name"><img v-if="profile.studio.banner" :src="profile.studio.banner" :alt="profile.studio.name" /><template v-else>{{ profile.studio.name }}</template></a>
      <span v-if="profile.online" :class="{ on: profile.online.now }">
        <Icon :name="profile.online.now ? 'circle-dot' : 'clock'" />
        <span>
          <template v-if="profile.online.now">{{ profile.online.said || 'Online' }}<template v-if="profile.online.since">, for {{ lasting(profile.online.since) }}</template></template>
          <template v-else-if="profile.online.seen">{{ profile.online.said ? `${profile.online.said}, last` : 'Last' }} seen <TimeAgo :at="profile.online.seen" /></template>
          <template v-else>{{ profile.online.said || 'Offline' }}</template>
          <template v-if="profile.online.place"> at {{ profile.online.place }}</template>
        </span>
      </span>
      <span v-if="profile.joined"><Icon name="calendar" />Joined {{ day(profile.joined) }}</span>
      <span>ID {{ profile.id }}</span>
    </p>
    <div class="acts member-acts">
      <MenuButton label="More" icon="ellipsis" icon-only fixed>
        <button type="button" @click="copy(href, 'The link is copied.')"><Icon name="link" />Copy link</button>
        <a :href="original(`/members/${profile.id}`)"><Icon name="external-link" />{{ profile.own ? 'Your' : 'Their' }} page on GameBanana</a>
        <a v-if="!profile.own" :href="gb(`/support/add?s=Member.${profile.id}`)"><Icon name="flag" />Report</a>
      </MenuButton>
    </div>
  </header>
</template>
