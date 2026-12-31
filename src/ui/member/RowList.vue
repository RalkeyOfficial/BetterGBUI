<script setup lang="ts" generic="T extends { key: string }">
import type { QueryKey } from '@tanstack/vue-query';
import type { ListSource } from '../../api/lists';
import MoreBelow from '../browse/MoreBelow.vue';
import { useList } from '../browse/useList';
import { amount } from '../format';

/** One list with its number above it, from which rows can go away. */
const props = defineProps<{ /** What to remember it as. */ of: QueryKey; source: ListSource<T>; one: string; more?: string; empty?: string }>();
const list = useList(() => props.of, () => props.source);
const { items, state, total } = list;
</script>

<template>
  <div class="row-list" :aria-busy="state === 'loading'">
    <p v-if="!items.length && state === 'done'" class="nothing">{{ empty ?? 'Nothing here yet.' }}</p>
    <template v-else>
      <p v-if="items.length" class="about-list muted">{{ amount(Math.max(total, items.length), one, more) }}</p>
      <slot :rows="items" :drop="(row: T) => list.drop(row.key)" />
    </template>
    <MoreBelow :list="list" />
  </div>
</template>
