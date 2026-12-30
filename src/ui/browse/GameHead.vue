<script setup lang="ts">
import { ref } from 'vue';
import { follow } from '../../api/acts';
import type { GamePage } from '../../api/games';
import { sectionOf } from '../../nav/sections';
import { gb } from '../../origin';
import { account, refreshAccount, reloadAccount } from '../account';
import { amount } from '../format';
import Icon from '../Icon.vue';
import MenuButton from '../MenuButton.vue';

const props = defineProps<{ game: GamePage }>();

// GameBanana's own groups and order.
const UPLOAD = [
  { title: 'Mod sections', models: ['Mod', 'Script', 'Sound', 'Tool'] },
  { title: 'Dev sections', models: ['Contest', 'Concept', 'Project', 'Request', 'Tutorial', 'Wip'] },
  { title: 'Social sections', models: ['Article', 'Blog', 'Event', 'News', 'Poll', 'Question', 'Thread', 'Ware'] },
];

const subscription = ref(props.game.subscription);
const subscribers = ref(props.game.subscribers);
const busy = ref(false);
const failed = ref(false);

async function toggle() {
  if (busy.value) return;
  busy.value = true;
  failed.value = false;
  try {
    if (!(account.value ?? (await refreshAccount())).loggedIn) return location.assign(gb('/members/account/login'));
    const now = await follow('Game', props.game.id, subscription.value);
    subscription.value = now.subscription;
    subscribers.value = now.subscribers ?? subscribers.value;
    // The page may be shown again without asking GameBanana for it.
    Object.assign(props.game, { subscription: subscription.value, subscribers: subscribers.value });
    reloadAccount();
  } catch {
    failed.value = true;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <header class="game-head">
    <img v-if="game.banner" class="banner" :src="game.banner" alt="" />
    <div class="who">
      <h1 data-focus tabindex="-1">{{ game.name }}</h1>
      <span class="muted">{{ amount(subscribers, 'subscriber') }}</span>
    </div>
    <div class="acts">
      <button type="button" class="btn" :class="{ on: subscription }" :aria-pressed="!!subscription" :disabled="busy" @click="toggle">
        <Icon :name="subscription ? 'check' : 'plus'" />{{ subscription ? 'Subscribed' : 'Subscribe' }}
      </button>
      <MenuButton label="Upload for this game" fixed>
        <template #button><Icon name="upload" /><span>Upload<span class="long"> for this game</span></span><Icon name="chevron-down" /></template>
        <div class="uploads">
          <div v-for="group in UPLOAD" :key="group.title">
            <p>{{ group.title }}</p>
            <a v-for="model in group.models" :key="model" :href="gb(`/${sectionOf(model).slug}/add?gameid=${game.id}`)">
              <Icon :name="sectionOf(model).icon" />{{ sectionOf(model).one }}
            </a>
          </div>
          <a class="last" :href="gb(`/modcats/add?gameid=${game.id}`)">Category missing? Add one</a>
        </div>
      </MenuButton>
    </div>
    <p v-if="failed" role="alert" class="full">GameBanana did not accept that. Try again in a moment.</p>
  </header>
</template>
