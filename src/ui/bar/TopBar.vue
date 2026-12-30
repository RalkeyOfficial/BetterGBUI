<script setup lang="ts">
import { computed, ref } from 'vue';
import { gb } from '../../origin';
import { account, refreshAccount } from '../account';
import Icon from '../Icon.vue';
import { followViewLinks } from '../views/router';
import AvatarMenu from './AvatarMenu.vue';
import BellMenu from './BellMenu.vue';
import BrowseMenu from './BrowseMenu.vue';
import GamesMenu from './GamesMenu.vue';
import MessagesMenu from './MessagesMenu.vue';
import SearchBox from './SearchBox.vue';

const topGames = computed(() => (account.value?.loggedIn ? account.value.games : account.value?.trending ?? []).slice(0, 5));

// Without an answer the bar keeps what the tab knew, or only the parts that need no account.
const failed = ref(false);
const load = () => {
  failed.value = false;
  refreshAccount().catch(() => (failed.value = true));
};
load();

/** To our own page, or to GameBanana's when that is what the visitor sees. */
function skip() {
  const target = document.querySelector('bgbui-view')?.shadowRoot?.querySelector('main') ?? document.querySelector<HTMLElement>('#MainContent');
  if (!target) return;
  target.tabIndex = -1;
  target.style.outline = 'none';
  target.focus();
}
</script>

<template>
  <header class="bar" @click="followViewLinks">
    <a class="skip" href="#" @click.prevent.stop="skip">Skip to content</a>
    <a class="logo" :href="gb('/')" aria-label="GameBanana, home"><span class="long">GameBanana</span><span class="short">GB</span></a>
    <BrowseMenu />
    <SearchBox />
    <div class="tools">
      <template v-if="account">
        <nav v-if="topGames.length" class="top-games" :aria-label="account.loggedIn ? 'Followed games' : 'Trending games'">
          <a v-for="game in topGames" :key="game.id" :href="game.url" :aria-label="game.name" :title="game.name">
            <img :src="game.icon" alt="" width="28" height="28" />
          </a>
        </nav>
        <GamesMenu :account="account" />
        <template v-if="account.loggedIn">
          <a class="upload" :href="gb('/add')" aria-label="Upload">
            <Icon name="upload" /><span class="label">Upload</span>
          </a>
          <BellMenu :account="account" />
          <MessagesMenu :account="account" />
          <AvatarMenu :key="account.id ?? 0" :account="account" />
        </template>
        <template v-else>
          <a class="text-link" :href="gb('/members/account/login')">Log in</a>
          <a class="text-link" :href="gb('/members/account/signup')">Sign up</a>
        </template>
      </template>
      <template v-else-if="failed">
        <span class="unknown" role="status">Your account did not load.</span>
        <button type="button" class="text-link" @click="load">Try again</button>
      </template>
    </div>
  </header>
</template>

<style>
.bar {
  position: fixed;
  inset: 0 0 auto;
  z-index: 99999;
  display: flex;
  align-items: center;
  gap: 12px;
  height: 56px;
  padding: 0 24px;
  border-bottom: 1px solid var(--line);
  background: var(--bg);
}

.skip:not(:focus) {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}

.skip:focus {
  position: absolute;
  top: 8px;
  left: 16px;
  z-index: 2;
  padding: 8px 14px;
  border-radius: var(--radius);
  background: var(--accent);
  color: var(--bg);
  font-weight: 600;
}

.unknown {
  color: var(--muted);
  font-size: 14px;
}

.logo {
  color: var(--accent);
  font-size: 18px;
  font-weight: 700;
}

.logo .short {
  display: none;
}

.tools {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
}

.top-games {
  display: flex;
  gap: 4px;
  margin-right: 4px;
}

.top-games a {
  padding: 4px;
  border-radius: var(--radius);
}

.top-games a:hover {
  background: var(--raised);
}

.top-games img {
  display: block;
  border-radius: 4px;
  object-fit: cover;
}

.upload {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  margin: 0 4px;
  padding: 0 14px;
  border-radius: var(--radius);
  background: var(--accent);
  color: var(--bg);
  font-weight: 600;
}

.upload:hover {
  background: #e3bb2f;
}

.text-link {
  display: flex;
  align-items: center;
  height: 40px;
  padding: 0 10px;
  border-radius: var(--radius);
  white-space: nowrap;
}

.text-link:hover {
  background: var(--raised);
}

@media (max-width: 1099px) {
  .top-games {
    display: none;
  }
}

@media (max-width: 759px) {
  .bar {
    position: absolute;
    flex-wrap: wrap;
    gap: 0 4px;
    height: 104px;
    padding: 0 12px;
    align-content: flex-start;
  }

  .bar > :not(.search, .skip) {
    margin-block: 8px 0;
  }

  .search {
    order: 1;
    flex: 1 0 100%;
    max-width: none;
    margin-top: 6px;
  }

  .logo .long,
  .upload .label {
    display: none;
  }

  .logo .short {
    display: inline;
  }

  .upload {
    padding: 0 10px;
  }
}
</style>
