<script setup lang="ts">
import { openPositions } from '../../api/guildLists';
import { viewHref } from '../../mode';
import { keys } from '../../queries/keys';
import '../guild/guild.css';
import PositionList from '../guild/PositionList.vue';
import '../post/post.css';
import { firstAnswer } from './firstAnswer';
import MoreBelow from './MoreBelow.vue';
import StudioBanner from './StudioBanner.vue';
import { useList } from './useList';

const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();
const list = useList(() => keys.feed('open positions'), () => openPositions);
const { items } = list;
firstAnswer(list, () => emit('ready'), (error) => emit('failed', error));
</script>

<template>
  <section class="post" aria-label="Open positions">
    <p class="muted">Studios that are looking for people. Open one to ask to join.</p>
    <ul class="studio-openings">
      <li v-for="one in items" :key="one.key">
        <a :href="viewHref({ name: 'guild', model: 'Studio', id: one.studio.id, tab: 'open', part: '' })"><StudioBanner :studio="one.studio" /></a>
        <PositionList :positions="one.positions" />
      </li>
    </ul>
    <MoreBelow :list="list" what="studios" />
  </section>
</template>

<style>
.studio-openings {
  margin-top: 20px;
  list-style: none;

  > li {
    display: grid;
    grid-template-columns: 200px minmax(0, 1fr);
    align-items: start;
    gap: 8px 24px;
    padding: 18px 0;
    border-top: 1px solid var(--line);
    overflow-wrap: anywhere;
  }

  > li > a img {
    display: block;
    width: 100%;
    max-height: 60px;
    object-fit: contain;
    object-position: left;
  }

  > li > a:hover b {
    color: var(--accent);
  }
}

@media (max-width: 759px) {
  .studio-openings > li {
    grid-template-columns: minmax(0, 1fr);
  }

  .studio-openings > li > a img {
    max-width: 200px;
  }
}
</style>
