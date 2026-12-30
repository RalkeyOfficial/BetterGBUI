<script setup lang="ts">
import { computed } from 'vue';
import type { Entry } from '../../api/entries';
import { sectionOf } from '../../nav/sections';
import { ago, short } from '../format';
import Icon from '../Icon.vue';
import MadeTitle from './MadeTitle.vue';
import { isShown, showAnyway } from './shown';

const props = defineProps<{ entry: Entry; long?: boolean; /** On the page of its game, which needs no name there. */ here?: boolean }>();

const covered = computed(() => props.entry.covered && !isShown(props.entry.key));
const picture = computed(() => (covered.value ? props.entry.blurred : props.entry.picture));
const place = computed(() => [props.entry.kind, !props.here && props.entry.game?.name].filter(Boolean).join(', '));
const some = (n: number, one: string) => `${short(n)} ${n === 1 ? one : `${one}s`}`;
const facts = computed(() => {
  const { by, likes, posts, views, added, state } = props.entry;
  return [
    props.long && by && `by ${by}`,
    state,
    likes && some(likes, 'like'),
    posts && some(posts, 'comment'),
    views && some(views, 'view'),
    added && `${ago(added)} ago`,
  ].filter(Boolean).join(', ');
});
</script>

<template>
  <li class="story">
    <button v-if="covered" type="button" class="thumb" :aria-label="`Sensitive content, show the picture of ${entry.name}`" @click="showAnyway(entry.key)">
      <img v-if="picture" :src="picture" alt="" loading="lazy" /><Icon name="eye-off" />
    </button>
    <span v-else class="thumb"><img v-if="picture" :src="picture" alt="" loading="lazy" /><Icon v-else :name="sectionOf(entry.model).icon" /></span>
    <a :href="entry.url">
      <MadeTitle :name="entry.name" :look="entry.look" />
      <small>{{ place }}</small>
      <small v-if="facts">{{ facts }}</small>
    </a>
  </li>
</template>
