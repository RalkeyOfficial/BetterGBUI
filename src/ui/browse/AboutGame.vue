<script setup lang="ts">
import { computed } from 'vue';
import { type GamePage, loadSpotlight } from '../../api/games';
import { keys } from '../../queries/keys';
import Icon from '../Icon.vue';
import EntryBanner from './EntryBanner.vue';
import EntryStory from './EntryStory.vue';
import PartFailed from './PartFailed.vue';
import { useLoad } from './useLoad';

const props = defineProps<{ game: GamePage }>();

const spotlight = useLoad((signal) => loadSpotlight(`Game/${props.game.id}`, signal), () => [...keys.game(props.game.id), 'spotlight']);
const released = computed(() => {
  const date = new Date(`${props.game.released.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
});
const website = computed(() => (URL.canParse(props.game.homepage) ? new URL(props.game.homepage).hostname : ''));
const level = (role: string) => role.charAt(0).toUpperCase() + role.slice(1);
</script>

<template>
  <div class="about">
    <section>
      <h2>Active in the community</h2>
      <PartFailed v-if="spotlight.failed.value" what="This part" @retry="spotlight.retry" />
      <p v-else-if="spotlight.data.value && !spotlight.data.value.entries.length" class="muted">It is quiet here at the moment.</p>
      <ul v-else class="stories one"><EntryStory v-for="entry in spotlight.data.value?.entries" :key="entry.key" :entry="entry" long /></ul>
    </section>
    <div>
      <section>
        <h2>Details</h2>
        <dl>
          <template v-if="released"><dt>Released</dt><dd>{{ released }}</dd></template>
          <template v-if="game.short"><dt>Short name</dt><dd>{{ game.short }}</dd></template>
          <template v-if="website"><dt>Website</dt><dd><a class="link" :href="game.homepage" rel="noopener">{{ website }}</a></dd></template>
          <template v-if="game.installers.length">
            <dt>Mod manager</dt>
            <dd><a v-for="tool in game.installers" :key="tool.url" class="link" :href="tool.url"><img v-if="tool.icon" :src="tool.icon" alt="" width="20" height="20" />{{ tool.name }}</a></dd>
          </template>
        </dl>
      </section>
      <section v-if="game.managers.length">
        <h2>Managers</h2>
        <div class="people">
          <a v-for="person in game.managers" :key="person.id" :href="person.url || undefined">
            <img v-if="person.avatar" :src="person.avatar" alt="" /><span v-else class="face"><Icon name="user" /></span><span><b>{{ person.name }}</b><small>{{ level(person.role) }}</small></span>
          </a>
        </div>
      </section>
      <section v-if="spotlight.data.value?.groups.length">
        <h2>Studios and clubs</h2>
        <ul><EntryBanner v-for="{ entry, note } in spotlight.data.value.groups" :key="entry.key" :entry="entry" :note="note" /></ul>
      </section>
    </div>
  </div>
</template>
