<script setup lang="ts">
import { computed } from 'vue';
import { type GamePage, loadGuides, loadRules } from '../../api/games';
import { keys } from '../../queries/keys';
import { safeHtml } from '../safeHtml';
import EntryStory from './EntryStory.vue';
import PartFailed from './PartFailed.vue';
import { useLoad } from './useLoad';

const props = defineProps<{ game: GamePage }>();

const guides = useLoad((signal) => loadGuides(props.game.id, signal), () => [...keys.game(props.game.id), 'guides']);
const rules = useLoad(
  async (signal) => (await loadRules(props.game.id, signal)).map((rule) => ({ ...rule, text: safeHtml(rule.text) })),
  () => [...keys.game(props.game.id), 'rules'],
);
const welcome = computed(() => safeHtml(props.game.welcome));
const empty = computed(
  () => !welcome.value && !props.game.installers.length && guides.data.value?.length === 0 && rules.data.value?.length === 0,
);
</script>

<template>
  <p v-if="empty" class="nothing">The managers of this game have not written anything to get started with.</p>
  <div v-else class="about">
    <div>
      <section v-if="welcome">
        <h2>Welcome</h2>
        <!-- Built up again from plain formatting only. -->
        <div class="prose" v-html="welcome" />
      </section>
      <section v-if="guides.failed.value || guides.data.value?.length">
        <h2>Start here</h2>
        <PartFailed v-if="guides.failed.value" what="The guides" @retry="guides.retry" />
        <ul v-else class="stories one guides"><EntryStory v-for="guide in guides.data.value" :key="guide.key" :entry="guide" long here /></ul>
      </section>
      <section v-if="game.installers.length">
        <h2>{{ game.installers.length > 1 ? 'Mod managers' : 'Mod manager' }}</h2>
        <p>Installs mods for this game with one click.</p>
        <div class="installers">
          <a v-for="tool in game.installers" :key="tool.url" class="btn" :href="tool.url"><img v-if="tool.icon" :src="tool.icon" alt="" />{{ tool.name }}</a>
        </div>
      </section>
    </div>
    <section v-if="rules.failed.value || rules.data.value">
      <h2>Rules for uploading here</h2>
      <PartFailed v-if="rules.failed.value" what="The rules" @retry="rules.retry" />
      <p v-else-if="!rules.data.value!.length" class="muted">Only GameBanana's own rules apply.</p>
      <div v-else class="rules">
        <details v-for="rule in rules.data.value" :key="rule.id">
          <summary>{{ rule.name }}</summary>
          <div class="prose" v-html="rule.text" />
        </details>
      </div>
    </section>
  </div>
</template>
