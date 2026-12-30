<script setup lang="ts">
import { reactive, ref } from 'vue';
import { apiGet } from '../../api/client';
import type { NavLink } from '../../nav/links';
import { gameSections } from '../../nav/sections';
import { gb } from '../../origin';
import type { Account, Game } from '../../session';
import Icon from '../Icon.vue';
import MenuButton from '../MenuButton.vue';

const props = defineProps<{ account: Account }>();

const opened = ref<number | null>(null);
const sections = reactive<Record<number, NavLink[] | 'loading' | 'failed'>>({});

async function toggle(game: Game) {
  opened.value = opened.value === game.id ? null : game.id;
  if (opened.value === null || Array.isArray(sections[game.id])) return;
  sections[game.id] = 'loading';
  sections[game.id] = await apiGet<string[]>(`Game/${game.id}/NonEmptySections`)
    .then((models) => gameSections(game.id, models))
    .catch(() => 'failed' as const);
}

const own = (path: string) => gb(path.replace('{id}', String(props.account.id)));
</script>

<template>
  <MenuButton v-if="!account.loggedIn" label="Trending games" icon="gamepad-2">
    <ul>
      <li v-for="game in account.trending" :key="game.id">
        <a :href="game.url"><img :src="game.icon" alt="" width="24" height="24" />{{ game.name }}</a>
      </li>
    </ul>
    <hr />
    <a :href="gb('/games')">All games</a>
  </MenuButton>

  <MenuButton v-else label="My games" icon="gamepad-2">
    <p v-if="!account.games.length" class="panel-text">
      You do not follow any games yet. Open a game and choose Subscribe to see it here.
    </p>
    <template v-else>
      <p class="panel-title">Games you follow</p>
      <ul>
        <li v-for="game in account.games" :key="game.id">
          <div class="game">
            <a :href="game.url"><img :src="game.icon" alt="" width="24" height="24" />{{ game.name }}</a>
            <button
              type="button"
              :aria-label="`Sections of ${game.name}`"
              :title="`Sections of ${game.name}`"
              :aria-expanded="opened === game.id"
              @click="toggle(game)"
            >
              <Icon name="chevron-down" />
            </button>
          </div>
          <div v-if="opened === game.id" class="sections">
            <a :href="gb(`/add?gameid=${game.id}`)">Upload for this game</a>
            <a :href="gb(`/games/cattree/${game.id}`)">Category tree</a>
            <p v-if="sections[game.id] === 'loading'" class="panel-text">Loading sections...</p>
            <p v-else-if="sections[game.id] === 'failed'" class="panel-text">
              The sections could not be loaded. They are on the game's own page.
            </p>
            <template v-else>
              <a v-for="link in sections[game.id] as NavLink[]" :key="link.href" :href="link.href">{{ link.name }}</a>
            </template>
          </div>
        </li>
      </ul>
    </template>
    <hr />
    <a v-if="account.games.length" :href="own('/members/settings/subbedgameorder/{id}')">Order of your games</a>
    <a v-if="account.games.length" :href="own('/members/network/subscriptions/{id}?selectedTab=3')">Manage followed games</a>
    <a :href="gb('/games')">All games</a>
  </MenuButton>
</template>

<style>
.panel img {
  flex: none;
  border-radius: 3px;
  object-fit: cover;
}

.game {
  display: flex;
  gap: 2px;
}

.game a {
  flex: 1;
}

.game button {
  display: grid;
  place-items: center;
  flex: none;
  width: 38px;
  border-radius: 4px;
}

.game button[aria-expanded='true'] .icon {
  rotate: 180deg;
}

.sections {
  margin: 2px 0 8px 21px;
  padding-left: 13px;
  border-left: 1px solid var(--line);
}

.sections a {
  min-height: 34px;
  padding-block: 5px;
}
</style>
