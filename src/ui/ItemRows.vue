<script lang="ts">
export interface Row {
  key: string;
  name: string;
  href: string;
  desc?: string;
  note?: string;
  /** A number that needs attention. */
  alert?: number | null;
  /** A number that is just information. */
  amount?: number | null;
  /** Something that cannot be undone. */
  danger?: boolean;
}
</script>

<script setup lang="ts">
defineProps<{ rows: Row[] }>();
</script>

<template>
  <ul class="rows">
    <li v-for="row in rows" :key="row.key">
      <a :href="row.href" :class="{ danger: row.danger }">
        <span class="name">
          {{ row.name }}
          <span v-if="row.alert" class="count">{{ row.alert }}</span>
          <span v-else-if="row.amount" class="amount">{{ row.amount.toLocaleString('en') }}</span>
        </span>
        {{ ' ' }}<span v-if="row.desc" class="desc">{{ row.desc }}</span>
        {{ ' ' }}<small v-if="row.note">{{ row.note }}</small>
      </a>
    </li>
  </ul>
</template>

<style>
.rows li {
  border-top: 1px solid var(--line);
}

.rows li:last-child {
  border-bottom: 1px solid var(--line);
}

.rows a {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: 2px 20px;
  margin: 0 -10px;
  padding: 12px 10px;
}

.rows a:hover {
  background: var(--raised);
}

.rows .name {
  display: flex;
  align-items: center;
  gap: 10px;
  font-weight: 600;
}

.rows .danger .name {
  color: var(--danger);
}

.rows .count {
  margin-left: 0;
}

.rows .amount,
.rows .desc,
.rows small {
  color: var(--muted);
  font-weight: 400;
}

.rows small {
  grid-column: 1 / -1;
  font-size: 13px;
}

@media (max-width: 759px) {
  .rows a {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
