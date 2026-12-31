<script setup lang="ts">
import { computed } from 'vue';
import type { Entry } from '../../api/entries';
import { sectionOf } from '../../nav/sections';
import { amount } from '../format';
import Icon from '../Icon.vue';
import EntryNumbers from './EntryNumbers.vue';
import MadeTitle from './MadeTitle.vue';
import PlayButton from './PlayButton.vue';
import { player } from './player';
import { isShown, showAnyway } from './shown';
import SoundControls from './SoundControls.vue';

const props = defineProps<{
  entry: Entry;
  /** Lists over all games name the game of each entry instead of its category. */
  withGame?: boolean;
  /** Shows when it was added, also when it was updated later. */
  added?: boolean;
  /** Said on the picture instead of the section. */
  label?: string;
  /** The section the whole list is about, which need not be repeated. */
  model?: string;
  /** Says what it was featured as. */
  awards?: boolean;
  /** Too small for every number. */
  small?: boolean;
}>();

const covered = computed(() => props.entry.covered && !isShown(props.entry.key));
const picture = computed(() => (covered.value ? props.entry.blurred : props.entry.picture ?? (props.entry.banner || null)));
const label = computed(() => {
  if (props.label) return props.label;
  const { kind, state, progress, model } = props.entry;
  const said = [model === 'Mod' || model === props.model ? '' : kind, state].filter(Boolean).join(': ');
  return said + (progress && !props.small ? `${said && ', '}${progress}%` : '');
});
const place = computed(() => {
  const { game, category, items, kind } = props.entry;
  if (props.withGame && game) return game.name;
  return category || (items === null ? kind : amount(items, 'item'));
});
</script>

<template>
  <article class="tile">
    <div v-if="entry.audio && !covered" class="shot heard">
      <img v-if="picture" :src="picture" alt="" loading="lazy" />
      <PlayButton :entry="entry" />
      <img v-if="withGame && entry.game?.icon" class="game-icon" :src="entry.game.icon" alt="" :title="entry.game.name" loading="lazy" />
      <SoundControls v-if="player.key === entry.key" :sound="entry.key" />
      <span v-else-if="label" class="kind">{{ label }}</span>
    </div>
    <component
      v-else
      :is="covered ? 'button' : 'a'"
      class="shot"
      :type="covered ? 'button' : undefined"
      :href="covered ? undefined : entry.url"
      :tabindex="covered ? undefined : -1"
      :aria-hidden="covered ? undefined : true"
      :aria-label="covered ? `Sensitive content, show the picture of ${entry.name}` : undefined"
      @click="covered && showAnyway(entry.key)"
    >
      <img v-if="picture" :src="picture" alt="" loading="lazy" />
      <span v-else-if="!covered" class="no-picture"><img v-if="entry.icon" :src="entry.icon" alt="" loading="lazy" /><Icon v-else :name="sectionOf(entry.model).icon" /></span>
      <span v-if="covered" class="cover"><Icon name="eye-off" />Sensitive content<br />Click to show</span>
      <img v-if="withGame && entry.game?.icon" class="game-icon" :src="entry.game.icon" alt="" :title="entry.game.name" loading="lazy" />
      <span v-if="label" class="kind">{{ label }}</span>
    </component>
    <a class="info" :href="entry.url">
      <MadeTitle :name="entry.name" :look="entry.look" /><span v-if="label && !covered" class="sr">, {{ label }}, </span>
      <span class="by"><span>{{ place }}</span><span v-if="entry.by">, by {{ entry.by }}</span></span>
      <span v-if="awards && entry.awards.length" class="award" :title="entry.awards.join(', ')">{{ entry.awards[0] }}<template v-if="entry.awards.length > 1"> and {{ entry.awards.length - 1 }} more</template></span>
    </a>
    <EntryNumbers :entry="entry" :added="added" />
  </article>
</template>
