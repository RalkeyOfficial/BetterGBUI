<script setup lang="ts">
import { computed } from 'vue';
import { readConfig } from '../../api/games';
import { columnsOf, RANK_COLUMNS, type RankColumn, type RankPeriod, studioRanks } from '../../api/guildLists';
import { filterKey } from '../../api/lists';
import { keys } from '../../queries/keys';
import { full, short } from '../format';
import { setQuery, useAddress } from '../views/router';
import Choices from './Choices.vue';
import { firstAnswer } from './firstAnswer';
import MoreBelow from './MoreBelow.vue';
import StudioBanner from './StudioBanner.vue';
import { useList } from './useList';
import { useLoad } from './useLoad';

const emit = defineEmits<{ ready: []; failed: [error: unknown] }>();

const PERIODS = [{ value: 'Recent', name: 'Recent' }, { value: 'All', name: 'All time' }, { value: 'Average', name: 'Average' }];
const SECTION = filterKey('Section');
const FIRST = 'RecentCount';

// The address has GameBanana's own names for the order and the section.
const address = useAddress();
const order = computed(() => {
  const [, period = '', by = ''] = /^(Recent|Average)?(\w+)$/.exec(address.value.searchParams.get('_sSort') || FIRST) ?? [];
  const columns = columnsOf(period as RankPeriod);
  const section = address.value.searchParams.get(SECTION) ?? '';
  return { period: period as RankPeriod, by: columns.includes(by as RankColumn) ? (by as RankColumn) : columns[0]!, section: ['all', 'any'].includes(section) ? '' : section };
});
const columns = computed(() => columnsOf(order.value.period));
const setSort = (sort: string) => setQuery({ _sSort: sort === FIRST ? null : sort });
const period = computed({
  get: () => order.value.period || 'All',
  set: (value) => {
    const to = value === 'All' ? '' : (value as RankPeriod);
    setSort(to + (columnsOf(to).includes(order.value.by) ? order.value.by : columnsOf(to)[0]!));
  },
});
const setBy = (by: string) => setSort(order.value.period + by);
const valueOf = (event: Event) => (event.target as HTMLSelectElement).value;

const { data: config } = useLoad(() => readConfig('Studio/AllRanks'), () => keys.kept('config', 'Studio/AllRanks'));
/** Without GameBanana's list only the one in the address. */
const sections = computed(() => {
  const known = config.value?.selects.find(({ key }) => key === 'Section')?.options.filter(({ value }) => value !== 'all') ?? [];
  const { section } = order.value;
  return section && !known.some(({ value }) => value === section) ? [...known, { value: section, name: section }] : known;
});

const list = useList(() => [...keys.feed('studio ranks'), order.value.period, order.value.by, order.value.section], () => studioRanks(order.value));
const { items, stale, state } = list;
firstAnswer(list, () => emit('ready'), (error) => emit('failed', error));
</script>

<template>
  <section aria-label="Ranks">
    <div class="toolbar">
      <Choices v-model="period" label="Period" :options="PERIODS" />
      <span class="tail rank-tail">
        <label class="rank-order">Order <select :value="order.by" @change="setBy(valueOf($event))"><option v-for="column in columns" :key="column" :value="column">{{ RANK_COLUMNS[column] }}</option></select></label>
        <label>Section <select :value="order.section" @change="setQuery({ [SECTION]: valueOf($event) })"><option value="">All sections</option><option v-for="one in sections" :key="one.value" :value="one.value">{{ one.name }}</option></select></label>
      </span>
    </div>
    <p v-if="!items.length && state === 'done'" class="nothing">No studio has a rank here.</p>
    <table v-else-if="items.length" class="studio-ranks" :class="{ stale }">
      <thead>
        <tr>
          <th scope="col"><span class="sr">Place</span></th>
          <th scope="col">Studio</th>
          <th v-for="column in columns" :key="column" scope="col" :class="{ here: column === order.by }" :aria-sort="column === order.by ? 'descending' : undefined"><button type="button" @click="setBy(column)">{{ RANK_COLUMNS[column] }}<span v-if="column === order.by" aria-hidden="true"> ↓</span></button></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in items" :key="row.key">
          <td>{{ full(row.place) }}<small v-if="row.moved" :class="row.moved > 0 ? 'rank-up' : 'rank-down'" :title="`${row.moved > 0 ? 'Up' : 'Down'} ${Math.abs(row.moved)} since yesterday`">{{ row.moved > 0 ? '▲' : '▼' }}{{ Math.abs(row.moved) }}</small></td>
          <td><a :href="row.studio.url"><StudioBanner :studio="row.studio" /></a></td>
          <td v-for="column in columns" :key="column" :class="{ here: column === order.by }"><template v-for="one in row.columns" :key="one.column"><template v-if="one.column === column">{{ short(one.amount) }}<small>#{{ full(one.place) }}</small></template></template></td>
        </tr>
      </tbody>
    </table>
    <MoreBelow :list="list" what="studios" />
  </section>
</template>

<style>
.browse .rank-tail label {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--muted);
}

.browse .rank-tail select {
  width: auto;
  height: 36px;
  color: var(--text);
}

.browse .rank-tail .rank-order {
  display: none;
}

.studio-ranks {
  width: 100%;
  border-collapse: collapse;

  :is(th, td) {
    padding: 10px 16px 10px 0;
    border-bottom: 1px solid var(--line);
    font-variant-numeric: tabular-nums;
    text-align: right;
  }

  :is(th, td):first-child {
    width: 48px;
    color: var(--muted);
  }

  :is(th, td):nth-child(2) {
    overflow-wrap: anywhere;
    text-align: left;
  }

  :is(th, td):last-child {
    padding-right: 0;
  }

  th {
    color: var(--muted);
    font-weight: 400;
  }

  th button {
    height: 32px;
    padding: 0;
  }

  th button:hover {
    color: var(--text);
  }

  th.here button {
    color: var(--accent);
    font-weight: 600;
  }

  img {
    display: block;
    max-width: 190px;
    height: 40px;
    object-fit: contain;
    object-position: left;
  }

  a:hover b {
    color: var(--accent);
  }

  small {
    display: block;
    color: var(--muted);
  }

  .rank-up {
    color: var(--green);
  }

  .rank-down {
    color: var(--danger);
  }
}

@media (max-width: 759px) {
  .browse .rank-tail .rank-order {
    display: flex;
  }

  .studio-ranks {
    :is(th, td):nth-child(n + 3):not(.here) {
      display: none;
    }

    .here {
      padding-right: 0;
    }

    img {
      max-width: 150px;
    }
  }
}
</style>
