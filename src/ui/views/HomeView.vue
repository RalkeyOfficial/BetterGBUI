<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import type { EntryGame } from '../../api/entries';
import { type GameSet, loadPicks, loadSpotlight, readTopGames } from '../../api/games';
import { type FeedSort, homeFeed } from '../../api/lists';
import { type View, viewHref } from '../../mode';
import { gb } from '../../origin';
import { keys } from '../../queries/keys';
import { account } from '../account';
import Artwork from '../browse/Artwork.vue';
import Choices from '../browse/Choices.vue';
import EntryList from '../browse/EntryList.vue';
import EntryStory from '../browse/EntryStory.vue';
import GamePicker from '../browse/GamePicker.vue';
import { hiddenGames, hideGame, showGame } from '../browse/hiddenGames';
import { pickArtwork } from '../browse/homeArtwork';
import PartFailed from '../browse/PartFailed.vue';
import Picks from '../browse/Picks.vue';
import { useList } from '../browse/useList';
import { useLoad } from '../browse/useLoad';
import { short } from '../format';
import Icon from '../Icon.vue';
import { goTo, setQuery, useAddress } from './router';

defineProps<{ view: View }>();
const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();

const SETS: { value: GameSet; name: string }[] = [
  { value: 'Trending', name: 'Trending' },
  { value: 'Classics', name: 'Classics' },
  { value: 'New', name: 'New' },
];
const ORDERS: { value: FeedSort; name: string }[] = [
  { value: 'default', name: 'Trending' },
  { value: 'new', name: 'New' },
  { value: 'updated', name: 'Updated' },
];
const FOLLOWED = '_bFilterBySubscribedGames';

const address = useAddress();
const picks = useLoad((signal) => loadPicks(signal), () => keys.feed('picks'));
const games = useLoad(() => readTopGames(), () => keys.kept('top games'));
const spotlight = useLoad((signal) => loadSpotlight('Util/Homepage', signal), () => keys.feed('spotlight'));
const set = ref<GameSet>('Trending');
const hiding = ref(false);
/** Counts what was picked, because the field has to be empty again after each one. */
const picked = ref(0);
function hide(game: EntryGame) {
  hideGame(game);
  picked.value++;
}

const artwork = ref('');
const stopPicking = watch(
  picks.data,
  async (found) => {
    if (!found) return;
    // One is enough, so it does not change when the picks are refreshed.
    nextTick(() => stopPicking());
    artwork.value = await pickArtwork(found);
  },
  { immediate: true },
);

const order = computed<FeedSort>({
  get: () => ORDERS.find((o) => o.value === address.value.searchParams.get('_sSort'))?.value ?? 'default',
  set: (value) => setQuery({ _sSort: value === 'default' ? null : value }),
});
const followed = computed(() => !!account.value?.loggedIn && address.value.searchParams.get(FOLLOWED) === 'true');
const list = useList(
  () => [...keys.feed('home'), order.value, followed.value, hiddenGames.value.map((g) => g.id)],
  () => homeFeed(order.value, { followed: followed.value, hidden: hiddenGames.value.map((g) => g.id) }),
);

// One part is enough for a page. Without any, GameBanana's own homepage is better.
const parts = computed(() => [picks, games, spotlight].map((part) => (part.data.value ? 'ready' : part.failed.value ? 'failed' : 'loading')));
watch(
  [parts, list.state],
  () => {
    if (list.items.value.length || list.state.value === 'done' || parts.value.includes('ready')) emit('ready');
    else if (list.state.value === 'failed' && !parts.value.includes('loading')) emit('failed', list.error.value);
  },
  { flush: 'post', immediate: true },
);
</script>

<template>
  <div>
    <Artwork v-if="artwork" :key="artwork" :src="artwork" />
    <p v-if="account && !account.loggedIn" class="welcome">
      GameBanana is where people share mods for their games. <a class="link" :href="gb('/members/account/signup')">Sign up</a> to follow games and share your own.
    </p>
    <section class="block">
      <div class="head">
        <h1 data-focus tabindex="-1">Best of GameBanana</h1>
        <a class="link push" :href="viewHref({ name: 'featured', model: 'Mod' })">All featured</a>
      </div>
      <Picks :picks="picks" />
    </section>

    <div class="two block">
      <section>
        <div class="head">
          <h2>Games</h2>
          <Choices v-model="set" label="Which games" :options="SETS" />
          <GamePicker label="Search games" hint="Search games" lens @pick="goTo(viewHref({ name: 'game', id: $event.id, tab: 'Mod' }))" />
          <a class="link" :href="viewHref({ name: 'games' })">All games</a>
        </div>
        <PartFailed v-if="games.failed.value" what="The games" @retry="games.retry" />
        <div v-else class="game-rows">
          <a v-for="game in games.data.value?.[set].slice(0, 18)" :key="game.id" :href="game.url">
            <img v-if="game.icon" :src="game.icon" alt="" loading="lazy" />
            <span><b :title="game.name">{{ game.name }}</b><small>{{ short(game.mods ?? 0) }} mods</small></span>
          </a>
        </div>
      </section>
      <section>
        <div class="head">
          <h2>From the community</h2>
          <a class="link push" :href="viewHref({ name: 'community', tab: 'spotlight' })">All of the community</a>
        </div>
        <PartFailed v-if="spotlight.failed.value" what="The community" @retry="spotlight.retry" />
        <ul v-else class="stories one">
          <EntryStory v-for="entry in spotlight.data.value?.entries.slice(0, 5)" :key="entry.key" :entry="entry" />
        </ul>
      </section>
    </div>

    <section class="block" aria-labelledby="bgbui-more">
      <div class="head"><h2 id="bgbui-more">Mods and more</h2></div>
      <div class="toolbar">
        <Choices v-model="order" label="Order" :options="ORDERS" />
        <span class="tail">
          <label v-if="account?.loggedIn" class="toggle">
            <input type="checkbox" :checked="followed" @change="setQuery({ [FOLLOWED]: ($event.target as HTMLInputElement).checked ? 'true' : null })" />Only games I follow
          </label>
          <button type="button" class="btn" :aria-expanded="hiding" @click="hiding = !hiding">
            <Icon name="eye-off" />Hide games<span v-if="hiddenGames.length" class="num">{{ hiddenGames.length }}</span>
          </button>
        </span>
      </div>
      <div v-if="hiding" class="filters">
        <div class="one"><span>Hide everything of this game</span><GamePicker :key="picked" label="Hide everything of this game" hint="Search for a game" @pick="hide" /></div>
        <div class="checks">
          <button v-for="game in hiddenGames" :key="game.id" type="button" class="btn" :aria-label="`Show ${game.name} again`" @click="showGame(game.id)">
            <img v-if="game.icon" :src="game.icon" alt="" width="20" height="20" />{{ game.name }}<Icon name="x" />
          </button>
          <span v-if="!hiddenGames.length" class="muted">No games hidden.</span>
        </div>
      </div>
      <EntryList :list="list" with-game :added="order === 'new'">
        <p class="nothing">{{ followed ? 'Nothing here yet. Subscribe to a game on its page to follow it.' : 'There is nothing here yet.' }}</p>
      </EntryList>
    </section>
  </div>
</template>
