<script setup lang="ts">
import { computed } from 'vue';
import { type StudioAward, studioAwards } from '../../api/guildLists';
import { keys } from '../../queries/keys';
import { firstAnswer } from './firstAnswer';
import MoreBelow from './MoreBelow.vue';
import { useList } from './useList';

const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();
const list = useList(() => keys.feed('studio awards'), () => studioAwards);
const { items } = list;
firstAnswer(list, () => emit('ready'), (error) => emit('failed', error));

const monthOf = ({ at }: StudioAward) => new Date(at * 1000).toLocaleDateString('en', { month: 'long', year: 'numeric' });
const months = computed(() => {
  const groups = new Map<string, StudioAward[]>();
  for (const one of items.value) groups.set(monthOf(one), [...(groups.get(monthOf(one)) ?? []), one]);
  return [...groups];
});
</script>

<template>
  <section aria-label="Awards">
    <p class="muted">Every month GameBanana rewards the studios that posted the most and the best.</p>
    <section v-for="[month, awards] in months" :key="month" class="award-month">
      <h2>{{ month }}</h2>
      <ul>
        <li v-for="one in awards" :key="one.key"><a :href="one.studio.url"><img v-if="one.studio.banner" :src="one.studio.banner" alt="" loading="lazy" /><b>{{ one.studio.name }}</b><small>{{ one.title }}</small></a></li>
      </ul>
    </section>
    <MoreBelow :list="list" what="awards" />
  </section>
</template>

<style>
.award-month {
  margin-top: 28px;

  h2 {
    margin-bottom: 14px;
  }

  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
    gap: 24px;
    list-style: none;
  }

  li {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  a {
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    height: 100%;
  }

  a:hover b {
    color: var(--accent);
  }

  img {
    width: 100%;
    height: 66px;
    margin-bottom: 8px;
    object-fit: contain;
    object-position: left;
  }

  small {
    color: var(--muted);
  }
}

@media (max-width: 759px) {
  .award-month ul {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 18px 14px;
  }

  .award-month img {
    height: 48px;
  }
}
</style>
